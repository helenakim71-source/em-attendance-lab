"use server";

import { revalidatePath } from "next/cache";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { isMissingColumnError, isMissingTableError, isVisitorColumnError } from "@/lib/data";
import { nextGradeValue } from "@/lib/grades";
import { toVisitType, normalizeDateValue } from "@/lib/visitors";
import type { AttendanceStatus, SundayDuty, TalentLog, VisitType } from "@/lib/types";

function revalidateStudentViews(groupId?: string) {
  if (groupId) revalidatePath(`/groups/${groupId}`);
  revalidatePath("/");
  revalidatePath("/report");
  revalidatePath("/offering");
}

export async function saveAttendance(
  groupId: string,
  weekDate: string,
  records: { studentId: string; status: AttendanceStatus }[]
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const normalizedWeek = normalizeDateValue(weekDate);
  if (!normalizedWeek) return { ok: false, error: "주일 날짜를 확인해 주세요." };
  const supabase = getSupabase();
  const memberType = groupId === "TEACHER" ? "teacher" : "student";
  const rows = records.map((r) => ({
    student_id: r.studentId,
    week_date: normalizedWeek,
    status: r.status,
    group_id: groupId,
    member_type: memberType,
    updated_at: new Date().toISOString(),
  }));
  const { error } = await supabase
    .from("attendance_records")
    .upsert(rows, { onConflict: "student_id,week_date" });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/offering");
  revalidatePath("/");
  revalidatePath("/report");
  return { ok: true };
}

export async function saveOffering(
  weekDate: string,
  amount: number,
  note?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const normalizedWeek = normalizeDateValue(weekDate);
  if (!normalizedWeek) return { ok: false, error: "주일 날짜를 확인해 주세요." };
  const supabase = getSupabase();
  const { error } = await supabase.from("offerings").upsert(
    [{ week_date: normalizedWeek, amount, note: note ?? null, updated_at: new Date().toISOString() }],
    { onConflict: "week_date" }
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/offering");
  revalidatePath("/report");
  return { ok: true };
}

export async function addStudent(
  groupId: string,
  name: string,
  grade?: string,
  dob?: string,
  contactInfo?: string,
  firstVisitDate?: string | null,
  visitType?: VisitType | null,
  visitEndDate?: string | null,
  note?: string | null
): Promise<{
  ok: boolean;
  error?: string;
  student?: {
    id: string;
    groupId: string;
    name: string;
    grade: string | null;
    dob: string | null;
    contactInfo: string | null;
    firstVisitDate: string | null;
    visitType: VisitType | null;
    visitEndDate: string | null;
    note: string | null;
    bandInvitedAt: string | null;
  };
}> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();

  const { data: existing } = await supabase
    .from("students")
    .select("sort_order")
    .eq("group_id", groupId)
    .eq("active", true)
    .order("sort_order", { ascending: false })
    .limit(1);

  const maxOrder = existing?.[0]?.sort_order ?? 0;

  const baseRow = {
    group_id: groupId,
    name,
    grade: grade ?? null,
    dob: dob ?? null,
    contact_info: contactInfo ?? null,
    sort_order: maxOrder + 1,
  };
  const wantsFirstVisit = firstVisitDate !== undefined;
  const visitValue = normalizeDateValue(firstVisitDate);
  const wantsVisitor = visitType !== undefined || visitEndDate !== undefined || note !== undefined;
  const visitorType = toVisitType(visitType);
  const visitorFields = {
    visit_type: visitorType,
    visit_end_date: visitorType === "short_term" ? normalizeDateValue(visitEndDate) : null,
    note: note?.trim() ? note.trim() : null,
  };

  const insertRow = (row: Record<string, unknown>) =>
    supabase.from("students").insert([row]).select().single();

  const payload: Record<string, unknown> = { ...baseRow };
  if (wantsFirstVisit) payload.first_visit_date = visitValue;
  if (wantsVisitor) Object.assign(payload, visitorFields);

  let { data, error } = await insertRow(payload);

  // SQL 마이그레이션 전(방문 유형 컬럼 없음): 방문 컬럼만 빼고 재시도
  if (error && wantsVisitor && isVisitorColumnError(error)) {
    delete payload.visit_type;
    delete payload.visit_end_date;
    delete payload.note;
    ({ data, error } = await insertRow(payload));
  }

  // first_visit_date 컬럼도 없을 때
  if (error && wantsFirstVisit && isMissingColumnError(error, "first_visit_date")) {
    delete payload.first_visit_date;
    ({ data, error } = await insertRow(payload));
  }

  if (error) return { ok: false, error: error.message };

  revalidateStudentViews(groupId);
  return {
    ok: true,
    student: {
      id: data.id,
      groupId: data.group_id,
      name: data.name,
      grade: data.grade,
      dob: data.dob,
      contactInfo: data.contact_info,
      firstVisitDate: data.first_visit_date ?? null,
      visitType: toVisitType(data.visit_type),
      visitEndDate: data.visit_end_date ?? null,
      note: data.note ?? null,
      bandInvitedAt: data.band_invited_at ?? null,
    },
  };
}

export async function moveStudent(
  studentId: string,
  fromGroupId: string,
  toGroupId: string,
  options?: { clearVisitInfo?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();

  // 이동할 그룹의 최대 sort_order 조회
  const { data: existing } = await supabase
    .from("students")
    .select("sort_order")
    .eq("group_id", toGroupId)
    .eq("active", true)
    .order("sort_order", { ascending: false })
    .limit(1);

  const maxOrder = existing?.[0]?.sort_order ?? 0;

  const patch: Record<string, unknown> = {
    group_id: toGroupId,
    sort_order: maxOrder + 1,
  };
  const clearVisitInfo = Boolean(options?.clearVisitInfo);
  // 정규반(A~E) 정착 이동: 방문 유형·종료 예정일만 비워요.
  // first_visit_date(첫 방문일)와 note(메모)는 반이 바뀌어도 그대로 보존됩니다.
  if (clearVisitInfo) {
    patch.visit_type = null;
    patch.visit_end_date = null;
  }

  let { error } = await supabase.from("students").update(patch).eq("id", studentId);

  // SQL 마이그레이션 전(방문 유형 컬럼 없음): 반 이동은 그대로 되게
  if (error && clearVisitInfo && isVisitorColumnError(error)) {
    delete patch.visit_type;
    delete patch.visit_end_date;
    const retry = await supabase.from("students").update(patch).eq("id", studentId);
    error = retry.error;
  }

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/groups/${fromGroupId}`);
  revalidatePath(`/groups/${toGroupId}`);
  revalidatePath("/");
  revalidatePath("/report");
  return { ok: true };
}


export async function removeStudent(
  studentId: string,
  groupId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase.from("students").update({ active: false }).eq("id", studentId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/");
  revalidatePath("/report");
  return { ok: true };
}

export async function addGroup(
  id: string,
  name: string,
  teacher?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase
    .from("groups")
    .insert([{ id: id.toUpperCase(), name, teacher: teacher ?? null, sort_order: 99 }]);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  return { ok: true };
}

export async function removeGroup(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase.from("groups").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  return { ok: true };
}

export async function updateGroupTeacher(
  id: string,
  teacher: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase.from("groups").update({ teacher }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  return { ok: true };
}

export async function addNotice(
  date: string,
  title: string,
  type: "event" | "announcement" | "holiday",
  description?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase
    .from("notices")
    .insert([{ date, title, type, description: description ?? null }]);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notice");
  return { ok: true };
}

export async function updateNotice(
  id: string,
  date: string,
  title: string,
  type: "event" | "announcement" | "holiday",
  description?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase
    .from("notices")
    .update({ date, title, type, description: description ?? null })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notice");
  return { ok: true };
}

export async function deleteNotice(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase.from("notices").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notice");
  return { ok: true };
}

export async function updateGroupName(
  id: string,
  name: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const { error } = await supabase.from("groups").update({ name }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/");
  revalidatePath("/groups/manage");
  return { ok: true };
}

export async function updateStudent(
  id: string,
  groupId: string,
  name: string,
  grade?: string,
  dob?: string,
  contactInfo?: string,
  firstVisitDate?: string | null,
  visitType?: VisitType | null,
  visitEndDate?: string | null,
  note?: string | null
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();

  const patch: Record<string, unknown> = {
    name,
    grade: grade ?? null,
    dob: dob ?? null,
    contact_info: contactInfo ?? null,
  };

  const wantsFirstVisit = firstVisitDate !== undefined;
  if (wantsFirstVisit) {
    patch.first_visit_date = normalizeDateValue(firstVisitDate);
  }

  const wantsVisit = visitType !== undefined || visitEndDate !== undefined || note !== undefined;
  if (visitType !== undefined) patch.visit_type = toVisitType(visitType);
  if (visitEndDate !== undefined) patch.visit_end_date = normalizeDateValue(visitEndDate);
  if (note !== undefined) patch.note = note?.trim() ? note.trim() : null;

  let { error } = await supabase.from("students").update(patch).eq("id", id);

  // SQL 마이그레이션 전(방문 유형 컬럼 없음): 방문 컬럼만 빼고 나머지 필드는 저장되게
  if (error && wantsVisit && isVisitorColumnError(error)) {
    delete patch.visit_type;
    delete patch.visit_end_date;
    delete patch.note;
    const retry = await supabase.from("students").update(patch).eq("id", id);
    error = retry.error;
  }

  // first_visit_date 컬럼도 없을 때: 첫 방문일만 빼고 나머지 필드는 저장되게
  if (
    error &&
    wantsFirstVisit &&
    "first_visit_date" in patch &&
    isMissingColumnError(error, "first_visit_date")
  ) {
    delete patch.first_visit_date;
    const retry = await supabase.from("students").update(patch).eq("id", id);
    error = retry.error;
  }

  if (error) return { ok: false, error: error.message };
  revalidateStudentViews(groupId);
  return { ok: true };
}

export async function addTalentLog(
  studentId: string,
  groupId: string,
  logDate: string,
  amount: number,
  reason?: string
): Promise<{ ok: boolean; error?: string; log?: TalentLog }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  if (!studentId) return { ok: false, error: "학생을 찾을 수 없어요." };
  const normalizedLogDate = normalizeDateValue(logDate);
  if (!normalizedLogDate) {
    return { ok: false, error: "날짜를 확인해 주세요." };
  }
  const value = Math.trunc(Number(amount));
  if (!Number.isFinite(value) || value === 0) {
    return { ok: false, error: "1 이상(또는 -1 이하)의 개수를 넣어 주세요." };
  }

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("talent_logs")
    .insert([
      {
        student_id: studentId,
        log_date: normalizedLogDate,
        amount: value,
        reason: reason?.trim() ? reason.trim() : null,
      },
    ])
    .select()
    .single();

  if (error) {
    if (isMissingTableError(error, "talent_logs")) {
      return {
        ok: false,
        error: "달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을 만들어 주세요.",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidateStudentViews(groupId);
  return {
    ok: true,
    log: {
      id: data.id,
      studentId: data.student_id,
      logDate: data.log_date,
      amount: data.amount,
      reason: data.reason,
      createdAt: data.created_at ?? null,
    },
  };
}

export async function deleteTalentLog(
  id: string,
  groupId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  if (!id) return { ok: false, error: "기록을 찾을 수 없어요." };
  const supabase = getSupabase();
  const { error } = await supabase.from("talent_logs").delete().eq("id", id);
  if (error) {
    if (isMissingTableError(error, "talent_logs")) {
      return {
        ok: false,
        error: "달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을 만들어 주세요.",
      };
    }
    return { ok: false, error: error.message };
  }
  revalidateStudentViews(groupId);
  return { ok: true };
}

/**
 * 여러 명에게 한 번에 달란트 적립 (일괄 insert 1회).
 * 같은 날짜 + 같은 사유로 이미 적립된 학생은 서버에서도 다시 걸러 중복 적립을 막아요.
 */
export async function addTalentLogsBulk(
  entries: { studentId: string; groupId: string }[],
  logDate: string,
  amount: number,
  reason?: string
): Promise<{ ok: boolean; error?: string; logs?: TalentLog[]; skippedCount?: number }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  if (!entries || entries.length === 0) return { ok: false, error: "학생을 선택해 주세요." };
  const normalizedLogDate = normalizeDateValue(logDate);
  if (!normalizedLogDate) {
    return { ok: false, error: "날짜를 확인해 주세요." };
  }
  const value = Math.trunc(Number(amount));
  if (!Number.isFinite(value) || value === 0) {
    return { ok: false, error: "1 이상(또는 -1 이하)의 개수를 넣어 주세요." };
  }
  const cleanReason = reason?.trim() ? reason.trim() : null;
  const supabase = getSupabase();

  const uniqueIds = Array.from(new Set(entries.map((e) => e.studentId).filter(Boolean)));
  if (uniqueIds.length === 0) return { ok: false, error: "학생을 선택해 주세요." };

  const { data: existingRows, error: existingError } = await supabase
    .from("talent_logs")
    .select("student_id, reason")
    .in("student_id", uniqueIds)
    .eq("log_date", normalizedLogDate);

  if (existingError) {
    if (isMissingTableError(existingError, "talent_logs")) {
      return {
        ok: false,
        error: "달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을 만들어 주세요.",
      };
    }
    return { ok: false, error: existingError.message };
  }

  const blocked = new Set<string>();
  ((existingRows ?? []) as { student_id: string; reason: string | null }[]).forEach((row) => {
    const rowReason = (row.reason ?? "").trim();
    if (rowReason === (cleanReason ?? "")) blocked.add(row.student_id);
  });

  const targets = entries.filter((e) => !blocked.has(e.studentId));
  const skippedCount = entries.length - targets.length;
  if (targets.length === 0) {
    return {
      ok: false,
      error: "선택한 학생 모두 같은 날짜·사유로 이미 적립되어 있어요.",
      skippedCount,
    };
  }

  const rows = targets.map((e) => ({
    student_id: e.studentId,
    log_date: normalizedLogDate,
    amount: value,
    reason: cleanReason,
  }));

  const { data, error } = await supabase.from("talent_logs").insert(rows).select();
  if (error) {
    if (isMissingTableError(error, "talent_logs")) {
      return {
        ok: false,
        error: "달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을 만들어 주세요.",
      };
    }
    return { ok: false, error: error.message };
  }

  const logs: TalentLog[] = (
    (data ?? []) as {
      id: string;
      student_id: string;
      log_date: string;
      amount: number;
      reason: string | null;
      created_at?: string | null;
    }[]
  ).map((row) => ({
    id: row.id,
    studentId: row.student_id,
    logDate: row.log_date,
    amount: row.amount,
    reason: row.reason,
    createdAt: row.created_at ?? null,
  }));

  Array.from(new Set(targets.map((e) => e.groupId).filter(Boolean))).forEach((gid) =>
    revalidateStudentViews(gid)
  );
  revalidatePath("/groups/[groupId]", "page");
  return { ok: true, logs, skippedCount };
}

/** 일괄 적립 되돌리기 — 방금 넣은 달란트 기록을 한 번에 삭제 */
export async function deleteTalentLogsBulk(
  ids: string[],
  groupIds: string[] = []
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const cleanIds = Array.from(new Set((ids ?? []).filter(Boolean)));
  if (cleanIds.length === 0) return { ok: false, error: "되돌릴 기록을 찾을 수 없어요." };
  const supabase = getSupabase();
  const { error } = await supabase.from("talent_logs").delete().in("id", cleanIds);
  if (error) {
    if (isMissingTableError(error, "talent_logs")) {
      return {
        ok: false,
        error: "달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을 만들어 주세요.",
      };
    }
    return { ok: false, error: error.message };
  }
  revalidatePath("/");
  revalidatePath("/report");
  Array.from(new Set(groupIds.filter(Boolean))).forEach((gid) => revalidatePath(`/groups/${gid}`));
  revalidatePath("/groups/[groupId]", "page");
  return { ok: true };
}

/** 새친구 체크리스트: 밴드 초대일 1탭 토글 (날짜 또는 해제=null) */
export async function updateStudentBandInvited(
  studentId: string,
  groupId: string,
  bandInvitedAt: string | null
): Promise<{ ok: boolean; error?: string; bandInvitedAt?: string | null }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  if (!studentId) return { ok: false, error: "학생을 찾을 수 없어요." };
  const normalized = bandInvitedAt ? normalizeDateValue(bandInvitedAt) : null;
  if (bandInvitedAt && !normalized) return { ok: false, error: "날짜를 확인해 주세요." };

  const supabase = getSupabase();
  const { error } = await supabase
    .from("students")
    .update({ band_invited_at: normalized })
    .eq("id", studentId);

  if (error) {
    if (isMissingColumnError(error, "band_invited_at")) {
      return {
        ok: false,
        error: "밴드 초대일 칸이 아직 없어요. Supabase SQL Editor에서 band_invited_at 컬럼을 추가해 주세요.",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidateStudentViews(groupId);
  return { ok: true, bandInvitedAt: normalized };
}

/** 주일 담당판 저장 (주일 1개 = 1행 upsert). 담당판은 오프닝 기도·헌금 기도 2개만 다루고,
 * 기존 praise_*·activity_lead·note 컬럼은 스키마 그대로 두며 건드리지 않는다. */
export async function saveSundayDuty(
  weekDate: string,
  duty: {
    openingPrayer?: string;
    offeringPrayer?: string;
  }
): Promise<{ ok: boolean; error?: string; duty?: SundayDuty }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const normalizedWeek = normalizeDateValue(weekDate);
  if (!normalizedWeek) {
    return { ok: false, error: "주일 날짜를 확인해 주세요." };
  }
  const clean = (v?: string) => (v?.trim() ? v.trim() : null);
  const row = {
    week_date: normalizedWeek,
    opening_prayer: clean(duty.openingPrayer),
    offering_prayer: clean(duty.offeringPrayer),
    updated_at: new Date().toISOString(),
  };
  const supabase = getSupabase();
  const { error } = await supabase.from("sunday_duties").upsert([row], { onConflict: "week_date" });
  if (error) {
    if (isMissingTableError(error, "sunday_duties")) {
      return {
        ok: false,
        error: "주일 담당판 테이블이 아직 없어요. Supabase SQL Editor에서 sunday_duties 테이블을 만들어 주세요.",
      };
    }
    return { ok: false, error: error.message };
  }
  revalidatePath("/notice");
  return {
    ok: true,
    duty: {
      weekDate: normalizedWeek,
      openingPrayer: row.opening_prayer,
      offeringPrayer: row.offering_prayer,
      praiseLead: null,
      praiseSong: null,
      activityLead: null,
      note: null,
    },
  };
}

export async function reorderStudents(
  updates: { id: string; sort_order: number }[]
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();
  const results = await Promise.all(
    updates.map((u) =>
      supabase.from("students").update({ sort_order: u.sort_order }).eq("id", u.id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { ok: false, error: failed.error.message };
  return { ok: true };
}

function ordinalSuffix(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

function nextGrade(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  if (["k", "kindergarten", "kinder", "킨더", "유치부", "유치원"].includes(lower)) {
    return "1st";
  }

  const match = text.match(/(\d{1,2})/);
  if (!match) return null;

  const current = Number(match[1]);
  if (current >= 12) return null; // 졸업 학년은 자동 변경 안 함

  const next = current + 1;
  return text.replace(/(\d{1,2})(st|nd|rd|th)?/i, (_m, _d, suffix) =>
    suffix ? `${next}${ordinalSuffix(next)}` : `${next}`
  );
}

export async function upgradeAllGrades(): Promise<{
  ok: boolean;
  error?: string;
  updatedCount?: number;
  skipped?: { name: string; grade: string }[];
}> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Supabase is not configured" };
  const supabase = getSupabase();

  const { data: students, error: fetchError } = await supabase
    .from("students")
    .select("id, name, grade")
    .eq("active", true)
    .neq("group_id", "TEACHER")
    .not("grade", "is", null);

  if (fetchError) return { ok: false, error: fetchError.message };

  const toUpdate: { id: string; grade: string }[] = [];
  const skipped: { name: string; grade: string }[] = [];

  (students ?? []).forEach((s) => {
    const original = (s.grade ?? "").trim();
    if (!original) return;
    const upgraded = nextGradeValue(original);
    if (upgraded) {
      toUpdate.push({ id: s.id, grade: upgraded });
    } else {
      skipped.push({ name: s.name, grade: original });
    }
  });

  if (toUpdate.length > 0) {
    const results = await Promise.all(
      toUpdate.map((u) =>
        supabase.from("students").update({ grade: u.grade }).eq("id", u.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) return { ok: false, error: failed.error.message };
  }

  revalidatePath("/groups/manage");
  revalidatePath("/groups/[groupId]", "page");
  revalidatePath("/");
  return { ok: true, updatedCount: toUpdate.length, skipped };
}
