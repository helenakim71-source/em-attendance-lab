import { formatStudentDisplayName } from "./display-name";
import { getGroupStyle } from "./group-styles";
import {
  groupOrderIndex,
  groupShortLabel,
  isRegularGroup,
  isTeacherGroup,
  isVisitorGroup,
} from "./groups";
import { getTeacherForYear } from "./teachersByYear";
import { getSupabase, isSupabaseConfigured } from "./supabase/client";
import { getKstToday, getKstYear } from "./dates";
import { computeStudentStat, filterTalentLogsByYear, sumTalentLogs } from "./attendance";
import type { AttendanceDay, AttendanceDayStatus } from "./attendance";
import { toVisitType } from "./visitors";
import {
  gradeValueAndLabel,
  usesYearEndRoster,
  type NewFriendItem,
  type NewFriendSummary,
  type OfferingMonthRow,
  type OfferingSummary,
  type OfferingWeekRow,
  type ReportData,
  type ReportStudentRow,
} from "./report";
import {
  REGULAR_SUMMARY_GROUP_IDS,
  emptyAttendanceSummary,
  type WeeklyAttendanceSummaryDetail,
} from "./attendance-summary";
import type {
  AttendanceRecord,
  AttendanceStatus,
  Group,
  GroupId,
  Notice,
  Student,
  SundayDuty,
  TalentLog,
  VisitType,
} from "./types";

export type MonthlyStat = {
  month: string;
  attendance: number;
  offering: number;
};

type DbGroup = {
  id: string;
  name: string;
  teacher: string | null;
  sort_order: number;
};

type DbStudent = {
  id: string;
  group_id: string;
  name: string;
  grade: string | null;
  dob: string | null;
  contact_info: string | null;
  first_visit_date?: string | null;
  visit_type?: string | null;
  visit_end_date?: string | null;
  note?: string | null;
  band_invited_at?: string | null;
  sort_order: number;
};

type DbNotice = {
  id: string;
  date: string;
  title: string;
  description: string | null;
  type: "event" | "announcement" | "holiday";
};

type DbAttendance = {
  student_id: string;
  status: AttendanceStatus;
};

type DbTalentLog = {
  id: string;
  student_id: string;
  log_date: string;
  amount: number;
  reason: string | null;
  created_at?: string | null;
};

type ActiveStudentRow = {
  id: string;
  group_id: string;
  name: string;
  grade: string | null;
  dob: string | null;
  contact_info: string | null;
  first_visit_date: string | null;
  visit_type: VisitType | null;
  visit_end_date: string | null;
  note: string | null;
  band_invited_at: string | null;
  sort_order: number;
};

function toGroup(row: DbGroup, studentCount: number, teacherCount = 0): Group {
  const style = getGroupStyle(row.id);
  const isTeacherGrp = row.id === "TEACHER";
  return {
    id: row.id as GroupId,
    name: row.name,
    teacher: row.teacher,
    studentCount,
    teacherCount,
    badgeLabel: isTeacherGrp ? "T" : row.id,
    memberLabel: isTeacherGrp ? "teachers" : "students",
    ...style,
  };
}

function toStudent(row: DbStudent): Student {
  return {
    id: row.id,
    groupId: row.group_id as GroupId,
    name: row.name,
    grade: row.grade,
    dob: row.dob,
    contactInfo: row.contact_info,
    firstVisitDate: row.first_visit_date ?? null,
    visitType: toVisitType(row.visit_type),
    visitEndDate: row.visit_end_date ?? null,
    note: row.note ?? null,
    bandInvitedAt: row.band_invited_at ?? null,
  };
}

function toTalentLog(row: DbTalentLog): TalentLog {
  return {
    id: row.id,
    studentId: row.student_id,
    logDate: row.log_date,
    amount: row.amount,
    reason: row.reason,
    createdAt: row.created_at ?? null,
  };
}

function toNotice(row: DbNotice): Notice {
  return {
    id: row.id,
    date: row.date,
    title: row.title,
    description: row.description,
    type: row.type,
  };
}

/** PGRST204(스키마 캐시에 컬럼 없음)·42703(컬럼 없음) 감지 — 마이그레이션 전에도 앱이 죽지 않게 */
export function isMissingColumnError(error: unknown, column: string): boolean {
  const e = error as { code?: string; message?: string } | null;
  if (!e) return false;
  const message = e.message ?? "";
  if (e.code === "42703" || e.code === "PGRST204") {
    return new RegExp(column, "i").test(message);
  }
  return new RegExp(column, "i").test(message) && /column|schema cache/i.test(message);
}

/** 42P01(테이블 없음)·PGRST205(스키마 캐시에 테이블 없음) 감지 */
export function isMissingTableError(error: unknown, table: string): boolean {
  const e = error as { code?: string; message?: string; details?: string } | null;
  if (!e) return false;
  if (e.code === "42P01" || e.code === "PGRST205") return true;
  const text = `${e.message ?? ""} ${e.details ?? ""}`;
  return new RegExp(table, "i").test(text) && /schema cache|could not find the table|does not exist/i.test(text);
}

/** 방문 유형 컬럼(visit_type · visit_end_date · note) 중 하나라도 스키마에 없을 때 (SQL 실행 전에도 앱이 죽지 않게) */
export function isVisitorColumnError(error: unknown): boolean {
  return (
    isMissingColumnError(error, "visit_type") ||
    isMissingColumnError(error, "visit_end_date") ||
    isMissingColumnError(error, "note")
  );
}

async function fetchGroupsOnce(): Promise<Group[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const [{ data: groups, error: groupsError }, { data: students, error: studentsError }] =
    await Promise.all([
      supabase.from("groups").select("*").order("sort_order"),
      supabase.from("students").select("group_id").eq("active", true),
    ]);

  if (groupsError) throw groupsError;
  if (studentsError) throw studentsError;

  const counts = (students ?? []).reduce<Record<string, number>>((acc, s) => {
    acc[s.group_id] = (acc[s.group_id] ?? 0) + 1;
    return acc;
  }, {});

  const teacherCount = counts["TEACHER"] ?? 0;

  return (groups as DbGroup[]).map((g) =>
    toGroup(g, counts[g.id] ?? 0, g.id === "TEACHER" ? teacherCount : 0)
  );
}

export async function fetchGroups(): Promise<Group[]> {
  return withRetry(fetchGroupsOnce);
}

export async function fetchGroupById(groupId: string): Promise<Group | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabase();

  const [{ data: groupRow, error: groupError }, { data: students, error: studentsError }] =
    await Promise.all([
      supabase.from("groups").select("*").eq("id", groupId).single(),
      supabase.from("students").select("group_id").eq("group_id", groupId).eq("active", true),
    ]);

  if (groupError || !groupRow) return null;
  if (studentsError) throw studentsError;

  return toGroup(groupRow as DbGroup, (students ?? []).length);
}

export async function fetchStudentsByGroup(groupId: string): Promise<Student[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("group_id", groupId)
    .eq("active", true)
    .order("sort_order");

  if (error) throw error;
  return (data as DbStudent[]).map(toStudent);
}

/**
 * 과거 연도(기준 연도 이하) 반 출석 페이지용 학생 명단 — 현재 students.group_id 대신 그 시절 반 기준.
 * 1) 그 주(weekDate) attendance_records의 group_id가 groupId인 활성 학생 (sort_order 순)
 * 2) 그 주에 이 반 기록이 하나도 없으면, 그 해 attendance_records에서 학생별 마지막 기록의 group_id가 groupId인 활성 학생
 * 활성 학생만 포함해 중복·테스트 행이 섞이지 않게 해요.
 */
export async function fetchGroupRosterForWeek(
  groupId: string,
  weekDate: string
): Promise<Student[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const [studentsRes, weekRes] = await Promise.all([
    supabase.from("students").select("*").eq("active", true).order("sort_order"),
    supabase
      .from("attendance_records")
      .select("student_id")
      .eq("week_date", weekDate)
      .eq("group_id", groupId),
  ]);
  if (studentsRes.error) throw studentsRes.error;
  if (weekRes.error) throw weekRes.error;

  const activeStudents = ((studentsRes.data ?? []) as DbStudent[]).map(toStudent);
  const weekIds = new Set(((weekRes.data ?? []) as { student_id: string }[]).map((r) => r.student_id));
  if (weekIds.size > 0) {
    return activeStudents.filter((s) => weekIds.has(s.id));
  }

  // 그 주에 이 반 기록이 없으면 그 해 마지막 출석 기록의 반(group_id) 기준
  const year = weekDate.slice(0, 4);
  const yearRecords = await fetchAllAttendanceRows(`${year}-01-01`, `${year}-12-31`);
  const lastGroupByStudent: Record<string, string> = {};
  for (const r of yearRecords) {
    if (!r.group_id) continue;
    lastGroupByStudent[r.student_id] = r.group_id;
  }
  return activeStudents.filter((s) => lastGroupByStudent[s.id] === groupId);
}

export async function fetchAttendanceForWeek(
  weekDate: string,
  studentIds: string[]
): Promise<AttendanceRecord[]> {
  if (!isSupabaseConfigured() || studentIds.length === 0) return [];

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("attendance_records")
    .select("student_id, status")
    .eq("week_date", weekDate)
    .in("student_id", studentIds);

  if (error) throw error;

  return (data as DbAttendance[]).map((r) => ({
    studentId: r.student_id,
    status: r.status,
  }));
}

export async function fetchOfferingForWeek(
  weekDate: string
): Promise<{ amount: number; note: string | null } | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("offerings")
    .select("amount, note")
    .eq("week_date", weekDate)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchNotices(): Promise<Notice[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = getSupabase();
  // 서버 UTC 기준 new Date().getFullYear()는 1/1 00~09시 KST에 작년이 돼서 KST 연도를 써요
  const thisYear = getKstYear();
  const startDate = `${thisYear}-01-01`;

  const { data, error } = await supabase
    .from("notices")
    .select("*")
    .gte("date", startDate)
    .order("date", { ascending: false });

  if (error) throw error;
  return (data as DbNotice[]).map(toNotice);
}

/**
 * 주일 출석 요약(복사용) 상세 — 기등록(A~E) · 방문(G/N) · 반별 출석 · 교사(활성) 출석.
 * Alumni(H, OB) · 참관 · 게스트는 제외해요.
 */
export async function fetchAttendanceSummaryDetailForWeek(
  weekDate: string
): Promise<WeeklyAttendanceSummaryDetail> {
  if (!isSupabaseConfigured()) return emptyAttendanceSummary(weekDate);
  const supabase = getSupabase();

  const [attRes, stuRes] = await Promise.all([
    supabase
      .from("attendance_records")
      .select("student_id, status, group_id, member_type")
      .eq("week_date", weekDate),
    supabase.from("students").select("id, group_id, active"),
  ]);
  if (attRes.error) throw attRes.error;
  if (stuRes.error) throw stuRes.error;

  const rows = (attRes.data ?? []) as {
    student_id: string;
    status: string;
    group_id: string | null;
    member_type: string | null;
  }[];
  if (rows.length === 0) return emptyAttendanceSummary(weekDate);

  const studentById = new Map(
    ((stuRes.data ?? []) as { id: string; group_id: string; active: boolean }[]).map((s) => [s.id, s])
  );
  const activeGroupIds = new Set<string>();
  studentById.forEach((s) => {
    if (s.active) activeGroupIds.add((s.group_id ?? "").toUpperCase());
  });

  const presentByGroup: Record<string, number> = {};
  let teacherPresent = 0;

  for (const r of rows) {
    if (r.status !== "present") continue;
    const stu = studentById.get(r.student_id);
    if (!stu || !stu.active) continue;
    const gid = ((r.group_id || stu.group_id || "") as string).toUpperCase();
    if (gid === "TEACHER" || r.member_type === "teacher") {
      teacherPresent++;
      continue;
    }
    if (gid === "H") continue; // Alumni(OB) — 학생 통계에서 제외
    if (!gid) continue;
    presentByGroup[gid] = (presentByGroup[gid] ?? 0) + 1;
  }

  // A~E는 항상 표시, G/N 등 다른 학생 반은 활성 학생이 있거나 출석이 있을 때만
  const groupIds = new Set<string>(REGULAR_SUMMARY_GROUP_IDS);
  activeGroupIds.forEach((gid) => {
    if (gid !== "TEACHER" && gid !== "H" && gid) groupIds.add(gid);
  });
  Object.keys(presentByGroup).forEach((gid) => groupIds.add(gid));

  const byGroup = Array.from(groupIds)
    .sort((a, b) => groupOrderIndex(a) - groupOrderIndex(b))
    .map((groupId) => ({ groupId, present: presentByGroup[groupId] ?? 0 }));

  const regularPresent = byGroup
    .filter((g) => (REGULAR_SUMMARY_GROUP_IDS as readonly string[]).includes(g.groupId))
    .reduce((sum, g) => sum + g.present, 0);
  const visitorPresent = byGroup
    .filter((g) => !(REGULAR_SUMMARY_GROUP_IDS as readonly string[]).includes(g.groupId))
    .reduce((sum, g) => sum + g.present, 0);

  return {
    weekDate,
    regularPresent,
    visitorPresent,
    teacherPresent,
    byGroup,
    hasRecords: true,
  };
}

/** 홈·리포트 상단 새친구 체크리스트 배지용 — G(방문)·N(신규) 활성 학생의 연락처/밴드 초대 현황 */
export async function fetchNewFriendChecklist(): Promise<NewFriendSummary> {
  if (!isSupabaseConfigured()) return { total: 0, missingContact: [], notInvited: [] };
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("active", true)
    .in("group_id", ["G", "N"])
    .order("group_id")
    .order("sort_order");
  if (error) {
    console.error("fetchNewFriendChecklist error", error);
    return { total: 0, missingContact: [], notInvited: [] };
  }

  const rows = (data ?? []) as DbStudent[];
  const toItem = (s: DbStudent): NewFriendItem => ({
    id: s.id,
    name: formatStudentDisplayName(s.name),
    groupId: s.group_id,
  });

  return {
    total: rows.length,
    missingContact: rows.filter((s) => !(s.contact_info ?? "").trim()).map(toItem),
    notInvited: rows.filter((s) => !s.band_invited_at).map(toItem),
  };
}

/** 달란트 일괄 적립 모달용: A~E 정규반 활성 학생 명단 (반 순서대로) — G 방문·N 신규 반은 달란트 제외 */
export async function fetchTalentGroupStudents(): Promise<
  { groupId: string; students: { id: string; name: string }[] }[]
> {
  if (!isSupabaseConfigured()) return [];
  const rows = await fetchActiveStudentsSafe();
  const targetIds = ["A", "B", "C", "D", "E"];
  return targetIds
    .map((groupId) => ({
      groupId,
      students: rows
        .filter((s) => s.group_id === groupId)
        .map((s) => ({ id: s.id, name: formatStudentDisplayName(s.name) })),
    }))
    .filter((g) => g.students.length > 0);
}

/** 주일 담당판 조회 — sunday_duties 테이블이 아직 없으면 available:false + 빈 값 */
export async function fetchSundayDuties(
  weekDates: string[]
): Promise<{ duties: Record<string, SundayDuty>; available: boolean }> {
  if (!isSupabaseConfigured() || weekDates.length === 0) return { duties: {}, available: true };
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("sunday_duties")
    .select(
      "week_date, opening_prayer, offering_prayer, praise_lead, praise_song, activity_lead, note"
    )
    .in("week_date", weekDates);
  if (error) {
    if (isMissingTableError(error, "sunday_duties")) return { duties: {}, available: false };
    console.error("fetchSundayDuties error", error);
    return { duties: {}, available: false };
  }

  type DutyRow = {
    week_date: string;
    opening_prayer: string | null;
    offering_prayer: string | null;
    praise_lead: string | null;
    praise_song: string | null;
    activity_lead: string | null;
    note: string | null;
  };
  const duties: Record<string, SundayDuty> = {};
  ((data ?? []) as DutyRow[]).forEach((row) => {
    duties[row.week_date] = {
      weekDate: row.week_date,
      openingPrayer: row.opening_prayer,
      offeringPrayer: row.offering_prayer,
      praiseLead: row.praise_lead,
      praiseSong: row.praise_song,
      activityLead: row.activity_lead,
      note: row.note,
    };
  });
  return { duties, available: true };
}

type AttendanceWeekStatusRow = { week_date: string; status: string };

/** 최근 12개월 차트용 — 주일 날짜와 출석 여부만 가볍게(학생 ID·구분 컬럼은 빼고) 조회 */
async function fetchAttendanceStatusRows(
  startDate: string,
  endDate: string
): Promise<AttendanceWeekStatusRow[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const pageQuery = (from: number) =>
    supabase
      .from("attendance_records")
      .select("week_date, status")
      .gte("week_date", startDate)
      .lte("week_date", endDate)
      .order("week_date")
      .order("student_id")
      .range(from, from + pageSize - 1);

  const [first, second] = await Promise.all([pageQuery(0), pageQuery(pageSize)]);
  if (first.error) throw first.error;
  const rows = (first.data ?? []) as AttendanceWeekStatusRow[];
  if (rows.length < pageSize) return rows;

  if (second.error) throw second.error;
  const secondRows = (second.data ?? []) as AttendanceWeekStatusRow[];
  rows.push(...secondRows);
  if (secondRows.length < pageSize) return rows;

  for (let from = pageSize * 2; ; from += pageSize) {
    const { data, error } = await pageQuery(from);
    if (error) throw error;
    const page = (data ?? []) as AttendanceWeekStatusRow[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

export async function fetchMonthlyStats(): Promise<MonthlyStat[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  // 서버(UTC)와 무관하게 KST 기준 연/월로 최근 12개월을 계산해요 (연말·연초 UTC 오차 방지)
  const [todayYear, todayMonth] = getKstToday().split("-").map(Number);
  const start = new Date(Date.UTC(todayYear, todayMonth - 1 - 11, 1));
  const startStr = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const endStr = `${todayYear}-12-31`;

  const [records, { data: offerings, error: offError }] = await Promise.all([
    fetchAttendanceStatusRows(startStr, endStr),
    supabase
      .from("offerings")
      .select("week_date, amount")
      .gte("week_date", startStr)
      .lte("week_date", endStr),
  ]);

  if (offError) throw offError;

  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(todayYear, todayMonth - 1 - i, 1));
    months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }

  // 주별 출석 인원, 월별 주차 목록
  const presentByWeek: Record<string, number> = {};
  const weeksByMonth: Record<string, Set<string>> = {};
  records.forEach((r) => {
    const month = r.week_date.slice(0, 7);
    if (!weeksByMonth[month]) weeksByMonth[month] = new Set();
    weeksByMonth[month].add(r.week_date);
    if (r.status === "present") {
      presentByWeek[r.week_date] = (presentByWeek[r.week_date] ?? 0) + 1;
    }
  });

  // 월별 주간 평균 출석
  const attendanceByMonth: Record<string, number> = {};
  Object.entries(weeksByMonth).forEach(([month, weeks]) => {
    const total = Array.from(weeks).reduce((sum, w) => sum + (presentByWeek[w] ?? 0), 0);
    attendanceByMonth[month] = weeks.size > 0 ? Math.round(total / weeks.size) : 0;
  });

  // 월별 헌금 합계
  const offeringByMonth: Record<string, number> = {};
  (offerings ?? []).forEach((o) => {
    const key = o.week_date.slice(0, 7);
    offeringByMonth[key] = (offeringByMonth[key] ?? 0) + o.amount;
  });

  return months.map((m) => ({
    month: m,
    attendance: attendanceByMonth[m] ?? 0,
    offering: offeringByMonth[m] ?? 0,
  }));
}

type AttendanceRow = {
  student_id: string;
  week_date: string;
  status: string;
  group_id?: string | null;
  member_type?: string | null;
};

export async function fetchAllAttendanceRows(startDate: string, endDate: string): Promise<AttendanceRow[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const rows: AttendanceRow[] = [];

  const pageQuery = (from: number) =>
    supabase
      .from("attendance_records")
      .select("student_id, week_date, status, group_id, member_type")
      .gte("week_date", startDate)
      .lte("week_date", endDate)
      .order("week_date")
      .order("student_id")
      .range(from, from + pageSize - 1);

  // 1페이지와 (있을 수 있는) 2페이지를 동시에 요청해요. 1페이지가 1000건이 안 되면 2페이지는 버려요.
  const [first, second] = await Promise.all([pageQuery(0), pageQuery(pageSize)]);
  if (first.error) throw first.error;
  const firstRows = (first.data ?? []) as AttendanceRow[];
  rows.push(...firstRows);
  if (firstRows.length < pageSize) return rows;

  if (second.error) throw second.error;
  const secondRows = (second.data ?? []) as AttendanceRow[];
  rows.push(...secondRows);
  if (secondRows.length < pageSize) return rows;

  // 3페이지부터는 남은 게 있을 때만 순차 조회
  for (let from = pageSize * 2; ; from += pageSize) {
    const { data, error } = await pageQuery(from);
    if (error) throw error;
    rows.push(...((data ?? []) as AttendanceRow[]));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

/**
 * 활성 학생 전원 (교사 반 포함).
 * 2026-12-28 스키마: contact_info · first_visit_date · visit_type · visit_end_date · note · band_invited_at.
 * SQL 마이그레이션 전(컬럼 없음: 42703/PGRST204)이라도 앱이 죽지 않게 단계별로 컬럼을 줄여 다시 조회해요.
 */
async function fetchActiveStudentsSafe(): Promise<ActiveStudentRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const baseCols = "id, group_id, name, grade, dob, contact_info, sort_order";
  const legacyCols = "id, group_id, name, grade, contact_info, sort_order";
  const withFirstVisit = `${baseCols}, first_visit_date`;
  const withVisitor = `${withFirstVisit}, visit_type, visit_end_date, note`;
  const withBand = `${withVisitor}, band_invited_at`;

  type RawStudent = {
    id: string;
    group_id: string;
    name: string;
    grade: string | null;
    dob?: string | null;
    contact_info?: string | null;
    first_visit_date?: string | null;
    visit_type?: string | null;
    visit_end_date?: string | null;
    note?: string | null;
    band_invited_at?: string | null;
    sort_order: number;
  };

  const normalize = (rows: RawStudent[]): ActiveStudentRow[] =>
    rows.map((s) => ({
      id: s.id,
      group_id: s.group_id,
      name: s.name,
      grade: s.grade,
      dob: s.dob ?? null,
      contact_info: s.contact_info ?? null,
      first_visit_date: s.first_visit_date ?? null,
      visit_type: toVisitType(s.visit_type),
      visit_end_date: s.visit_end_date ?? null,
      note: s.note ?? null,
      band_invited_at: s.band_invited_at ?? null,
      sort_order: s.sort_order,
    }));

  // 최신 컬럼부터 시도하고, 마이그레이션 전 컬럼 없음 오류면 한 단계씩 줄여 다시 조회
  const columnAttempts = [withBand, withVisitor, withFirstVisit, baseCols, legacyCols];
  let lastError: unknown = null;

  for (const cols of columnAttempts) {
    const res = await supabase
      .from("students")
      .select(cols)
      .eq("active", true)
      .order("sort_order");

    if (!res.error) return normalize((res.data ?? []) as unknown as RawStudent[]);

    const missingOptional =
      isMissingColumnError(res.error, "band_invited_at") ||
      isVisitorColumnError(res.error) ||
      isMissingColumnError(res.error, "first_visit_date") ||
      isMissingColumnError(res.error, "dob") ||
      isMissingColumnError(res.error, "contact_info");
    if (!missingOptional) throw res.error;
    lastError = res.error;
  }

  throw lastError;
}

/** 해당 연도 출석 기록 주일 (최근 날짜 먼저) — 전체 출석 기록 기준 */
export async function fetchYearWeeks(year: number): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];
  const records = await fetchAllAttendanceRows(`${year}-01-01`, `${year}-12-31`);
  return Array.from(new Set(records.map((r) => r.week_date))).sort((a, b) => b.localeCompare(a));
}

/**
 * 반 출석 페이지용: 해당 연도 주일 목록 + 반 학생들의 주일별 출석 상태.
 * 출석률을 클라이언트에서 바로 계산(첫 방문일 변경·신규 학생 추가에도 즉시 반영)하기 위해 원본만 전달.
 */
export async function fetchGroupYearAttendance(
  year: number,
  studentIds: string[]
): Promise<{
  weeks: string[];
  statusByStudent: Record<string, Record<string, AttendanceStatus>>;
}> {
  if (!isSupabaseConfigured()) return { weeks: [], statusByStudent: {} };

  const records = await fetchAllAttendanceRows(`${year}-01-01`, `${year}-12-31`);
  const idSet = new Set(studentIds);
  const weekSet = new Set<string>();
  const statusByStudent: Record<string, Record<string, AttendanceStatus>> = {};

  records.forEach((r) => {
    weekSet.add(r.week_date);
    if (idSet.has(r.student_id)) {
      if (!statusByStudent[r.student_id]) statusByStudent[r.student_id] = {};
      statusByStudent[r.student_id][r.week_date] = r.status as AttendanceStatus;
    }
  });

  const weeks = Array.from(weekSet).sort((a, b) => b.localeCompare(a));
  return { weeks, statusByStudent };
}

/**
 * 학생별 달란트 기록 조회.
 * year를 넘기면 그 해(log_date 1/1~12/31) 기록만 가져와요.
 * talent_logs 테이블이 아직 없으면(42P01/PGRST205) 빈 배열 + available:false 로 돌려요.
 */
export async function fetchTalentLogs(
  studentIds: string[],
  year?: number
): Promise<{ logs: TalentLog[]; available: boolean }> {
  if (!isSupabaseConfigured() || studentIds.length === 0) {
    return { logs: [], available: true };
  }
  const supabase = getSupabase();
  const logs: TalentLog[] = [];
  const chunkSize = 40;

  // 40명 단위로 나눠 조회하되, 청크는 서로 독립적이라 병렬로 보내요 (결과 순서는 Promise.all이 보장).
  const chunks: string[][] = [];
  for (let i = 0; i < studentIds.length; i += chunkSize) {
    chunks.push(studentIds.slice(i, i + chunkSize));
  }
  const results = await Promise.all(
    chunks.map((chunk) => {
      let query = supabase
        .from("talent_logs")
        .select("id, student_id, log_date, amount, reason, created_at")
        .in("student_id", chunk);
      if (year !== undefined) {
        query = query
          .gte("log_date", `${year}-01-01`)
          .lte("log_date", `${year}-12-31`);
      }
      return query
        .order("log_date", { ascending: false })
        .order("created_at", { ascending: false });
    })
  );

  for (const { data, error } of results) {
    if (error) {
      if (isMissingTableError(error, "talent_logs")) {
        return { logs: [], available: false };
      }
      console.error("fetchTalentLogs error", error);
      return { logs: [], available: false };
    }
    logs.push(...((data ?? []) as DbTalentLog[]).map(toTalentLog));
  }

  logs.sort(
    (a, b) =>
      b.logDate.localeCompare(a.logDate) ||
      (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
  );
  return { logs, available: true };
}

/**
 * 리포트 연도 선택용 — attendance_records · offerings · talent_logs에 기록이 있는 연도 목록.
 * 각 테이블의 가장 이른/늦은 날짜만 조회해 그 사이 연도를 채워요. 실패한 테이블(예: 표 없음)은 건너뜀.
 */
export async function fetchRecordedYears(): Promise<number[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const results = await Promise.all([
    supabase.from("attendance_records").select("week_date").order("week_date", { ascending: true }).limit(1),
    supabase.from("attendance_records").select("week_date").order("week_date", { ascending: false }).limit(1),
    supabase.from("offerings").select("week_date").order("week_date", { ascending: true }).limit(1),
    supabase.from("offerings").select("week_date").order("week_date", { ascending: false }).limit(1),
    supabase.from("talent_logs").select("log_date").order("log_date", { ascending: true }).limit(1),
    supabase.from("talent_logs").select("log_date").order("log_date", { ascending: false }).limit(1),
  ]);

  const dates: string[] = [];
  results.forEach((res) => {
    if (res.error) return;
    const rows = (res.data ?? []) as unknown as Record<string, unknown>[];
    rows.forEach((row) => {
      const value = row.week_date ?? row.log_date;
      if (typeof value === "string" && /^\d{4}-/.test(value)) dates.push(value);
    });
  });

  if (dates.length === 0) return [];
  const minYear = Math.min(...dates.map((d) => Number(d.slice(0, 4))));
  const maxYear = Math.max(...dates.map((d) => Number(d.slice(0, 4))));
  if (!Number.isFinite(minYear) || !Number.isFinite(maxYear) || maxYear < minYear) return [];

  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y++) years.push(y);
  return years;
}

function emptyOfferingSummary(year: number): OfferingSummary {
  const months: OfferingMonthRow[] = Array.from({ length: 12 }, (_, i) => {
    const mm = String(i + 1).padStart(2, "0");
    return {
      month: `${year}-${mm}`,
      monthLabel: `${i + 1}월`,
      avgAttendance: null,
      offering: null,
      offeringWeeks: 0,
      attendanceWeeks: 0,
    };
  });
  return {
    year,
    months,
    weeks: [],
    totalOffering: 0,
    offeringMonthCount: 0,
    offeringMonthAvg: null,
    offeringWeekCount: 0,
    attendanceWeekCount: 0,
    weeklyAvgAttendance: null,
    rangeStart: null,
    rangeEnd: null,
  };
}

function buildOfferingSummary(
  year: number,
  records: AttendanceRow[],
  offerings: { week_date: string; amount: number; note?: string | null }[]
): OfferingSummary {
  const monthPrefix = String(year);

  type WeekAgg = {
    studentPresent: number;
    studentTotal: number;
    teacherPresent: number;
    teacherTotal: number;
  };
  const weekAgg = new Map<string, WeekAgg>();
  for (const r of records) {
    if (!r.week_date.startsWith(monthPrefix)) continue;
    let agg = weekAgg.get(r.week_date);
    if (!agg) {
      agg = { studentPresent: 0, studentTotal: 0, teacherPresent: 0, teacherTotal: 0 };
      weekAgg.set(r.week_date, agg);
    }
    const isTeacher = r.member_type === "teacher";
    if (isTeacher) {
      agg.teacherTotal++;
      if (r.status === "present") agg.teacherPresent++;
    } else {
      agg.studentTotal++;
      if (r.status === "present") agg.studentPresent++;
    }
  }

  const offeringByWeek = new Map<string, { amount: number; note: string | null }>();
  for (const o of offerings) {
    if (!o.week_date.startsWith(monthPrefix)) continue;
    const prev = offeringByWeek.get(o.week_date);
    const note = o.note?.trim() ? o.note.trim() : (prev?.note ?? null);
    offeringByWeek.set(o.week_date, { amount: (prev?.amount ?? 0) + o.amount, note });
  }

  // 기록이 있는 주일 사이의 빈 주일(기록 자체가 없는 주)도 빠지지 않도록 일요일 간격을 채워요.
  const sortedWeekDates = Array.from(
    new Set([...weekAgg.keys(), ...offeringByWeek.keys()])
  ).sort((a, b) => a.localeCompare(b));
  const weekDates = fillSundayRange(sortedWeekDates);

  const weeks: OfferingWeekRow[] = weekDates.map((date, index) => {
    const agg = weekAgg.get(date);
    return {
      weekDate: date,
      weekNo: index + 1,
      studentPresent: agg ? agg.studentPresent : null,
      studentTotal: agg ? agg.studentTotal : null,
      teacherPresent: agg ? agg.teacherPresent : null,
      teacherTotal: agg ? agg.teacherTotal : null,
      totalPresent: agg ? agg.studentPresent + agg.teacherPresent : null,
      offering: offeringByWeek.get(date)?.amount ?? null,
      note: offeringByWeek.get(date)?.note ?? null,
    };
  });

  const months: OfferingMonthRow[] = Array.from({ length: 12 }, (_, i) => {
    const mm = String(i + 1).padStart(2, "0");
    const key = `${year}-${mm}`;
    const monthWeeks = weeks.filter((w) => w.weekDate.startsWith(key));
    const offWeeks = monthWeeks.filter((w) => w.offering !== null);
    const attWeeks = monthWeeks.filter((w) => w.totalPresent !== null);
    return {
      month: key,
      monthLabel: `${i + 1}월`,
      avgAttendance:
        attWeeks.length > 0
          ? Math.round(
              attWeeks.reduce((sum, w) => sum + (w.totalPresent ?? 0), 0) / attWeeks.length
            )
          : null,
      offering:
        offWeeks.length > 0
          ? offWeeks.reduce((sum, w) => sum + (w.offering ?? 0), 0)
          : null,
      offeringWeeks: offWeeks.length,
      attendanceWeeks: attWeeks.length,
    };
  });

  const totalOffering = offerings
    .filter((o) => o.week_date.startsWith(monthPrefix))
    .reduce((sum, o) => sum + o.amount, 0);
  const offeringMonths = months.filter((m) => m.offering !== null);
  const offeringMonthAvg =
    offeringMonths.length > 0 ? Math.round(totalOffering / offeringMonths.length) : null;

  const attWeeksAll = weeks.filter((w) => w.totalPresent !== null);
  const weeklyAvgAttendance =
    attWeeksAll.length > 0
      ? Math.round(
          (attWeeksAll.reduce((sum, w) => sum + (w.totalPresent ?? 0), 0) / attWeeksAll.length) *
            10
        ) / 10
      : null;

  return {
    year,
    months,
    weeks,
    totalOffering,
    offeringMonthCount: offeringMonths.length,
    offeringMonthAvg,
    offeringWeekCount: offerings.filter((o) => o.week_date.startsWith(monthPrefix)).length,
    attendanceWeekCount: attWeeksAll.length,
    weeklyAvgAttendance,
    rangeStart: weekDates[0] ?? null,
    rangeEnd: weekDates[weekDates.length - 1] ?? null,
  };
}

/**
 * /report 2탭(명단·헌금) + 엑셀 다운로드용 전체 데이터.
 * - students: 정규 반 A~E 활성 학생만 (통계·비율·명단·반별/학년별 요약·출석률 분모의 기준)
 * - visitorStudents: G(방문)·N(신규) 활성 학생 — 통계·비율·달란트에서 제외하고 엑셀 '명단' 시트에 방문(구분=방문) 행으로만 포함
 * - H(Alumni)는 리포트 통계·명단에서 제외
 * - 연도별 타임머신: 과거 연도(또는 기준 연도 2026)는 그 해 attendance_records의 학생별 마지막 정규반(A~E)
 *   group_id를 그 해의 소속 반으로 집계하고, 2027년 이후는 현재 students.group_id를 사용해요.
 */
export async function fetchReportData(year: number): Promise<ReportData> {
  if (!isSupabaseConfigured()) {
    return {
      year,
      generatedAt: getKstToday(),
      rosterBasis: usesYearEndRoster(year, getKstYear()) ? "snapshot" : "current",
      talentAvailable: true,
      students: [],
      visitorStudents: [],
      groupTeachers: {},
      offering: emptyOfferingSummary(year),
      weeks: [],
      newFriends: { total: 0, missingContact: [], notInvited: [] },
    };
  }

  const supabase = getSupabase();
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;

  const [groupsRes, studentRows, records, offeringsRes] = await Promise.all([
    supabase.from("groups").select("id, name, teacher, sort_order").order("sort_order"),
    fetchActiveStudentsSafe(),
    fetchAllAttendanceRows(start, end),
    supabase
      .from("offerings")
      .select("week_date, amount, note")
      .gte("week_date", start)
      .lte("week_date", end)
      .order("week_date"),
  ]);

  if (groupsRes.error) throw groupsRes.error;
  if (offeringsRes.error) throw offeringsRes.error;

  const groupRows = (groupsRes.data ?? []) as DbGroup[];
  const groupById = new Map(groupRows.map((g) => [g.id, g]));
  // 반별 담임은 보고 있는 연도(year) 기준 — teachersByYear 기록 우선, 없으면 라이브 groups.teacher
  const groupTeachers: Record<string, string | null> = {};
  groupRows.forEach((g) => {
    groupTeachers[g.id] = getTeacherForYear(year, g.id, g.teacher ?? null);
  });

  const weeksDesc = Array.from(new Set(records.map((r) => r.week_date))).sort((a, b) =>
    b.localeCompare(a)
  );

  const statusMap: Record<string, Record<string, AttendanceStatus>> = {};
  records.forEach((r) => {
    if (!statusMap[r.student_id]) statusMap[r.student_id] = {};
    statusMap[r.student_id][r.week_date] = r.status as AttendanceStatus;
  });

  // ── 연도별 타임머신 집계 ─────────────────────────────────────────────
  // 과거 연도(year < 올해) 또는 기준 연도(2026): 그 해 attendance_records(주일 오름차순)에서
  // 학생별 '가장 마지막 정규반(A~E) group_id'를 그 해의 소속 반으로 사용.
  // 2027년 이후(현재~미래): 지금 students.group_id 사용.
  // (2028년에 2027년을 조회할 때도 year < 올해라 같은 스냅샷 규칙이 자동 적용돼요)
  const yearEndRoster = usesYearEndRoster(year, getKstYear());
  const lastRegularGroupByStudent: Record<string, string> = {};
  if (yearEndRoster) {
    for (const r of records) {
      if (r.member_type === "teacher") continue;
      if (!isRegularGroup(r.group_id)) continue;
      lastRegularGroupByStudent[r.student_id] = r.group_id as string;
    }
  }

  /** 그 해 리포트에 넣을 소속 반 — null이면 이 해 리포트에서 제외 */
  const resolveYearGroup = (s: ActiveStudentRow): string | null => {
    if (!yearEndRoster) return s.group_id;
    const fromRecords = lastRegularGroupByStudent[s.id];
    if (fromRecords) return fromRecords;
    // 그 해 출석 기록이 0건인 학생: 현재 정규반(A~E)·활성이면 포함, 단 첫 방문일이 그 해 이후면 제외
    const firstVisitYear = Number((s.first_visit_date ?? "").slice(0, 4));
    if (Number.isFinite(firstVisitYear) && firstVisitYear > year) return null;
    if (isRegularGroup(s.group_id)) return s.group_id;
    // 방문(G)·신규(N)은 참고 시트용, Alumni(H)는 리포트에서 제외
    return s.group_id === "H" ? null : s.group_id;
  };

  // 교사 반(TEACHER)은 학생 통계·달란트 대상에서 제외
  const allStudentRows = studentRows.filter((s) => !isTeacherGroup(s.group_id));
  const reportDbRows = allStudentRows
    .map((s) => ({ student: s, groupId: resolveYearGroup(s) }))
    .filter((r): r is { student: ActiveStudentRow; groupId: string } => Boolean(r.groupId));
  // 정규 반 A~E만 통계·비율·명단에 포함 (G 방문·단기·1회, N 신규, H Alumni 제외)
  const regularDbRows = reportDbRows.filter((r) => isRegularGroup(r.groupId));
  // 참고용: G(방문)·N(신규) — 통계·비율·달란트·플리마켓 정산에서 제외
  const visitorDbRows = reportDbRows.filter((r) => isVisitorGroup(r.groupId));

  // 추가 달란트는 정규반(A~E) 학생 것만 — 출석 달란트(presentCount)와 같은 연도(year) 로그만 사용
  const { logs, available: talentAvailable } = await fetchTalentLogs(
    regularDbRows.map((r) => r.student.id),
    year
  );
  const talentByStudent: Record<string, TalentLog[]> = {};
  logs.forEach((log) => {
    if (!talentByStudent[log.studentId]) talentByStudent[log.studentId] = [];
    talentByStudent[log.studentId].push(log);
  });

  const toReportRow = (s: ActiveStudentRow, effectiveGroupId: string): ReportStudentRow => {
    const group = groupById.get(effectiveGroupId);
    // G(방문)·N(신규) 반은 달란트 카운팅에서 제외 (DB 원본은 그대로, 정규반 등록 시 자동 반영)
    const visitor = isVisitorGroup(effectiveGroupId);
    const stat = computeStudentStat(weeksDesc, statusMap[s.id], s.first_visit_date ?? null);
    const studentLogs = visitor
      ? []
      : filterTalentLogsByYear(talentByStudent[s.id] ?? [], year).sort(
          (a, b) =>
            b.logDate.localeCompare(a.logDate) ||
            (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
        );
    const extraTalent = visitor ? 0 : sumTalentLogs(studentLogs, year);
    const attendanceTalent = visitor ? 0 : stat.presentCount;
    // DB students.grade는 2027 기준이므로 보고 있는 연도(year) 기준으로 보정해 표시한다 (DB 원본은 그대로)
    const gl = gradeValueAndLabel(s.grade ?? null, year);
    const history: AttendanceDay[] = stat.history.map((h) => ({
      date: h.date,
      status: h.status as AttendanceDayStatus,
    }));

    return {
      id: s.id,
      rawName: s.name,
      displayName: formatStudentDisplayName(s.name),
      groupId: effectiveGroupId,
      groupName: group?.name ?? effectiveGroupId,
      groupShort: groupShortLabel(effectiveGroupId),
      teacher: getTeacherForYear(year, effectiveGroupId, group?.teacher ?? null),
      gradeRaw: s.grade ?? null,
      gradeValue: gl.gradeValue,
      gradeNumber: gl.gradeNumber,
      gradeLabel: gl.gradeLabel,
      firstVisitDate: s.first_visit_date ?? null,
      dob: s.dob ?? null,
      contactInfo: s.contact_info ?? null,
      visitType: s.visit_type,
      visitEndDate: s.visit_end_date,
      note: s.note,
      presentCount: stat.presentCount,
      absentCount: stat.absentCount,
      noRecordCount: stat.noRecordCount,
      eligibleWeeks: stat.eligibleWeeks,
      totalWeeks: stat.totalWeeks,
      excludedWeeks: stat.excludedWeeks,
      percentage: stat.percentage,
      history,
      attendanceTalent,
      extraTalent,
      totalTalent: attendanceTalent + extraTalent,
      talentLogs: studentLogs,
    };
  };

  const students: ReportStudentRow[] = regularDbRows.map((r) => toReportRow(r.student, r.groupId));
  const visitorStudents: ReportStudentRow[] = visitorDbRows.map((r) =>
    toReportRow(r.student, r.groupId)
  );

  const offering = buildOfferingSummary(
    year,
    records,
    ((offeringsRes.data ?? []) as { week_date: string; amount: number; note?: string | null }[]).map(
      (o) => ({
        week_date: o.week_date,
        amount: o.amount,
        note: o.note ?? null,
      })
    )
  );

  // 새친구(G 방문·N 신규) 체크리스트 — 연락처 없음 / 밴드 미초대
  const newFriendRows = allStudentRows.filter((s) => s.group_id === "G" || s.group_id === "N");
  const newFriends: NewFriendSummary = {
    total: newFriendRows.length,
    missingContact: newFriendRows
      .filter((s) => !(s.contact_info ?? "").trim())
      .map((s) => ({
        id: s.id,
        name: formatStudentDisplayName(s.name),
        groupId: s.group_id,
      })),
    notInvited: newFriendRows
      .filter((s) => !s.band_invited_at)
      .map((s) => ({
        id: s.id,
        name: formatStudentDisplayName(s.name),
        groupId: s.group_id,
      })),
  };

  return {
    year,
    generatedAt: getKstToday(),
    rosterBasis: yearEndRoster ? "snapshot" : "current",
    talentAvailable,
    students,
    visitorStudents,
    groupTeachers,
    offering,
    weeks: weeksDesc,
    newFriends,
  };
}

function fillSundayRange(sortedDates: string[]): string[] {
  if (sortedDates.length === 0) return [];
  const first = new Date(`${sortedDates[0]}T12:00:00Z`);
  const last = new Date(`${sortedDates[sortedDates.length - 1]}T12:00:00Z`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return sortedDates;
  const spanWeeks = Math.round((last.getTime() - first.getTime()) / (7 * 24 * 60 * 60 * 1000));
  // 비정상적으로 먼 날짜(다른 해 등)는 원래 목록을 그대로
  if (spanWeeks < 0 || spanWeeks > 60) return sortedDates;
  const filled: string[] = [];
  for (let week = 0; week <= spanWeeks; week++) {
    filled.push(new Date(first.getTime() + week * 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  }
  return filled;
}

export async function updateStudentSortOrder(
  updates: { id: string; sort_order: number }[]
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Not configured" };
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

export async function fetchGroupIds(): Promise<{ id: string; name: string }[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("groups")
    .select("id, name")
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as { id: string; name: string }[];
}

export async function fetchAttendanceCompletedGroups(
  weekDate: string
): Promise<Set<string>> {
  if (!isSupabaseConfigured()) return new Set();
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("attendance_records")
    .select("group_id")
    .eq("week_date", weekDate);

  if (error) throw error;

  return new Set((data ?? []).map((r) => r.group_id).filter(Boolean));
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2, delayMs = 800): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (i < retries) await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastError;
}
