import { formatStudentDisplayName } from "./display-name";
import { getGroupStyle } from "./group-styles";
import { groupOrderIndex, groupShortLabel, isTeacherGroup } from "./groups";
import { getSupabase, isSupabaseConfigured } from "./supabase/client";
import { getKstToday } from "./dates";
import { computeStudentStat, filterTalentLogsByYear, sumTalentLogs, averageRate } from "./attendance";
import type { AttendanceDay, AttendanceDayStatus } from "./attendance";
import { toVisitType } from "./visitors";
import {
  gradeValueAndLabel,
  isIncludedInAcademicReport,
  type OfferingMonthRow,
  type OfferingSummary,
  type OfferingWeekRow,
  type ReportData,
  type ReportGroupSummary,
  type ReportStudentRow,
} from "./report";
import type {
  AttendanceRecord,
  AttendanceStatus,
  Group,
  GroupId,
  Notice,
  Student,
  TalentLog,
  VisitType,
  WeeklyOffering,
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
  sort_order: number;
};

type DbNotice = {
  id: string;
  date: string;
  title: string;
  description: string | null;
  type: "event" | "announcement" | "holiday";
};

type DbOffering = {
  group_id: string;
  amount: number;
  note: string | null;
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
  first_visit_date: string | null;
  visit_type: VisitType | null;
  visit_end_date: string | null;
  note: string | null;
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
  const thisYear = new Date().getFullYear();
  const startDate = `${thisYear}-01-01`;

  const { data, error } = await supabase
    .from("notices")
    .select("*")
    .gte("date", startDate)
    .order("date", { ascending: false });

  if (error) throw error;
  return (data as DbNotice[]).map(toNotice);
}

export async function fetchAttendanceSummaryForWeek(weekDate: string): Promise<{
  studentPresent: number;
  studentTotal: number;
  teacherPresent: number;
  teacherTotal: number;
}> {
  if (!isSupabaseConfigured()) {
    return { studentPresent: 0, studentTotal: 0, teacherPresent: 0, teacherTotal: 0 };
  }
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("attendance_records")
    .select("member_type, status")
    .eq("week_date", weekDate);
  if (error) throw error;

  let studentPresent = 0, studentTotal = 0, teacherPresent = 0, teacherTotal = 0;
  (data ?? []).forEach((r) => {
    if (r.member_type === "teacher") {
      teacherTotal++;
      if (r.status === "present") teacherPresent++;
    } else {
      studentTotal++;
      if (r.status === "present") studentPresent++;
    }
  });
  return { studentPresent, studentTotal, teacherPresent, teacherTotal };
}

export async function fetchMonthlyStats(): Promise<MonthlyStat[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-01`;
  const endStr = `${today.getFullYear()}-12-31`;

  const [records, { data: offerings, error: offError }] = await Promise.all([
    fetchAllAttendanceRows(startStr, endStr),
    supabase.from("offerings").select("week_date, amount").gte("week_date", startStr),
  ]);

  if (offError) throw offError;

  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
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

export type AttendanceDayRecord = {
  date: string;
  status: "present" | "absent" | null; // null = 기록 없음
};

export type StudentAttendanceStat = {
  studentId: string;
  name: string;
  groupId: string;
  firstVisitDate: string | null;
  visitType: VisitType | null;
  visitEndDate: string | null;
  note: string | null;
  presentCount: number;
  absentCount: number;
  noRecordCount: number;
  /** 출석률 분모 (첫 방문일 이후 기록 주수) */
  eligibleWeeks: number;
  /** 해당 연도 전체 기록 주수 */
  allWeeks: number;
  excludedWeeks: number;
  /** eligibleWeeks가 0이면 null */
  percentage: number | null;
  history: AttendanceDayRecord[];
};

export type GroupAttendanceStat = {
  groupId: string;
  groupName: string;
  students: StudentAttendanceStat[];
};

type AttendanceRow = {
  student_id: string;
  week_date: string;
  status: string;
  member_type?: string | null;
};

async function fetchAllAttendanceRows(startDate: string, endDate: string): Promise<AttendanceRow[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const rows: AttendanceRow[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("attendance_records")
      .select("student_id, week_date, status, member_type")
      .gte("week_date", startDate)
      .lte("week_date", endDate)
      .order("week_date")
      .order("student_id")
      .range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as AttendanceRow[]));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

/**
 * 활성 학생 전원 (교사 반 포함).
 * 2026-12-27 스키마: first_visit_date · visit_type · visit_end_date · note.
 * SQL 마이그레이션 전(컬럼 없음: 42703/PGRST204)이라도 앱이 죽지 않게 단계별로 컬럼을 줄여 다시 조회해요.
 */
async function fetchActiveStudentsSafe(): Promise<ActiveStudentRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const baseCols = "id, group_id, name, grade, sort_order";
  const withFirstVisit = `${baseCols}, first_visit_date`;
  const withVisitor = `${withFirstVisit}, visit_type, visit_end_date, note`;

  type RawStudent = {
    id: string;
    group_id: string;
    name: string;
    grade: string | null;
    first_visit_date?: string | null;
    visit_type?: string | null;
    visit_end_date?: string | null;
    note?: string | null;
    sort_order: number;
  };

  const normalize = (rows: RawStudent[]): ActiveStudentRow[] =>
    rows.map((s) => ({
      id: s.id,
      group_id: s.group_id,
      name: s.name,
      grade: s.grade,
      first_visit_date: s.first_visit_date ?? null,
      visit_type: toVisitType(s.visit_type),
      visit_end_date: s.visit_end_date ?? null,
      note: s.note ?? null,
      sort_order: s.sort_order,
    }));

  const full = await supabase
    .from("students")
    .select(withVisitor)
    .eq("active", true)
    .order("sort_order");

  if (!full.error) return normalize((full.data ?? []) as RawStudent[]);

  // 방문 유형 컬럼이 아직 없을 때: 방문 컬럼만 빼고 다시 조회
  if (isVisitorColumnError(full.error)) {
    const withoutVisitor = await supabase
      .from("students")
      .select(withFirstVisit)
      .eq("active", true)
      .order("sort_order");
    if (!withoutVisitor.error) return normalize((withoutVisitor.data ?? []) as RawStudent[]);

    if (isMissingColumnError(withoutVisitor.error, "first_visit_date")) {
      const fallback = await supabase
        .from("students")
        .select(baseCols)
        .eq("active", true)
        .order("sort_order");
      if (fallback.error) throw fallback.error;
      return normalize((fallback.data ?? []) as RawStudent[]);
    }
    throw withoutVisitor.error;
  }

  if (isMissingColumnError(full.error, "first_visit_date")) {
    const fallback = await supabase
      .from("students")
      .select(baseCols)
      .eq("active", true)
      .order("sort_order");
    if (fallback.error) throw fallback.error;
    return normalize((fallback.data ?? []) as RawStudent[]);
  }

  throw full.error;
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

  for (let i = 0; i < studentIds.length; i += chunkSize) {
    const chunk = studentIds.slice(i, i + chunkSize);
    let query = supabase
      .from("talent_logs")
      .select("id, student_id, log_date, amount, reason, created_at")
      .in("student_id", chunk);
    if (year !== undefined) {
      query = query
        .gte("log_date", `${year}-01-01`)
        .lte("log_date", `${year}-12-31`);
    }
    const { data, error } = await query
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false });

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

export async function fetchYearlyAttendanceStats(
  year: number
): Promise<GroupAttendanceStat[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabase();

  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  const [{ data: groups, error: groupsError }, students, records] = await Promise.all([
    supabase.from("groups").select("id, name").order("sort_order"),
    fetchActiveStudentsSafe(),
    fetchAllAttendanceRows(startDate, endDate),
  ]);

  if (groupsError) throw groupsError;

  // 올해 기록이 있는 모든 주 (최근 날짜가 먼저)
  const allWeeks = Array.from(new Set(records.map((r) => r.week_date))).sort((a, b) =>
    b.localeCompare(a)
  );

  // 학생별 · 주별 상태
  const statusMap: Record<string, Record<string, "present" | "absent">> = {};
  records.forEach((r) => {
    if (!statusMap[r.student_id]) statusMap[r.student_id] = {};
    statusMap[r.student_id][r.week_date] = r.status as "present" | "absent";
  });

  return (groups ?? [])
    .filter((g) => !isTeacherGroup(g.id))
    .map((g) => {
      const groupStudents = students
        .filter((s) => s.group_id === g.id)
        .map((s) => {
          const stat = computeStudentStat(allWeeks, statusMap[s.id], s.first_visit_date ?? null);
          return {
            studentId: s.id,
            name: formatStudentDisplayName(s.name),
            groupId: g.id,
            firstVisitDate: s.first_visit_date ?? null,
            visitType: s.visit_type,
            visitEndDate: s.visit_end_date,
            note: s.note,
            presentCount: stat.presentCount,
            absentCount: stat.absentCount,
            noRecordCount: stat.noRecordCount,
            eligibleWeeks: stat.eligibleWeeks,
            allWeeks: stat.totalWeeks,
            excludedWeeks: stat.excludedWeeks,
            percentage: stat.percentage,
            history: stat.history as AttendanceDayRecord[],
          };
        })
        .sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1));

      return {
        groupId: g.id,
        groupName: g.name,
        students: groupStudents,
      };
    });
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
  offerings: { week_date: string; amount: number }[]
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

  const offeringByWeek = new Map<string, number>();
  for (const o of offerings) {
    if (!o.week_date.startsWith(monthPrefix)) continue;
    offeringByWeek.set(o.week_date, (offeringByWeek.get(o.week_date) ?? 0) + o.amount);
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
      offering: offeringByWeek.has(date) ? (offeringByWeek.get(date) as number) : null,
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

/** /report 4개 탭 + 엑셀 다운로드용 전체 데이터 */
export async function fetchReportData(year: number): Promise<ReportData> {
  if (!isSupabaseConfigured()) {
    return {
      year,
      generatedAt: getKstToday(),
      talentAvailable: true,
      students: [],
      groups: [],
      offering: emptyOfferingSummary(year),
      weeks: [],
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
      .select("week_date, amount")
      .gte("week_date", start)
      .lte("week_date", end)
      .order("week_date"),
  ]);

  if (groupsRes.error) throw groupsRes.error;
  if (offeringsRes.error) throw offeringsRes.error;

  const groupRows = (groupsRes.data ?? []) as DbGroup[];
  const groupById = new Map(groupRows.map((g) => [g.id, g]));

  const weeksDesc = Array.from(new Set(records.map((r) => r.week_date))).sort((a, b) =>
    b.localeCompare(a)
  );

  const statusMap: Record<string, Record<string, AttendanceStatus>> = {};
  records.forEach((r) => {
    if (!statusMap[r.student_id]) statusMap[r.student_id] = {};
    statusMap[r.student_id][r.week_date] = r.status as AttendanceStatus;
  });

  // 교사 반(TEACHER)은 학생 통계·달란트 대상에서 제외
  const studentDbRows = studentRows.filter((s) => !isTeacherGroup(s.group_id));

  // 추가 달란트는 출석 달란트(presentCount)와 같은 연도(year) 로그만 사용 — 연도 전환 시 이전 연도 정산이 섞이지 않게
  const { logs, available: talentAvailable } = await fetchTalentLogs(
    studentDbRows.map((s) => s.id),
    year
  );
  const talentByStudent: Record<string, TalentLog[]> = {};
  logs.forEach((log) => {
    if (!talentByStudent[log.studentId]) talentByStudent[log.studentId] = [];
    talentByStudent[log.studentId].push(log);
  });

  const students: ReportStudentRow[] = studentDbRows.map((s) => {
    const group = groupById.get(s.group_id);
    const stat = computeStudentStat(weeksDesc, statusMap[s.id], s.first_visit_date ?? null);
    const studentLogs = filterTalentLogsByYear(talentByStudent[s.id] ?? [], year).sort(
      (a, b) =>
        b.logDate.localeCompare(a.logDate) ||
        (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
    );
    const extraTalent = sumTalentLogs(studentLogs, year);
    const attendanceTalent = stat.presentCount;
    const gl = gradeValueAndLabel(s.grade ?? null);
    const history: AttendanceDay[] = stat.history.map((h) => ({
      date: h.date,
      status: h.status as AttendanceDayStatus,
    }));

    return {
      id: s.id,
      rawName: s.name,
      displayName: formatStudentDisplayName(s.name),
      groupId: s.group_id,
      groupName: group?.name ?? s.group_id,
      groupShort: groupShortLabel(s.group_id),
      teacher: group?.teacher ?? null,
      gradeRaw: s.grade ?? null,
      gradeValue: gl.gradeValue,
      gradeNumber: gl.gradeNumber,
      gradeLabel: gl.gradeLabel,
      firstVisitDate: s.first_visit_date ?? null,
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
  });

  const groups: ReportGroupSummary[] = groupRows
    .filter((g) => !isTeacherGroup(g.id))
    .map((g) => {
      const rows = students.filter((s) => s.groupId === g.id);
      const included = rows.filter(isIncludedInAcademicReport);
      return {
        id: g.id,
        name: g.name,
        short: groupShortLabel(g.id),
        teacher: g.teacher,
        sortOrder: g.sort_order,
        activeStudents: rows.length,
        includedCount: included.length,
        includedAvgPct: averageRate(included.map((r) => r.percentage)),
        allAvgPct: averageRate(rows.map((r) => r.percentage)),
      };
    })
    .sort(
      (a, b) => groupOrderIndex(a.id) - groupOrderIndex(b.id) || a.sortOrder - b.sortOrder
    );

  const offering = buildOfferingSummary(
    year,
    records,
    ((offeringsRes.data ?? []) as { week_date: string; amount: number }[]).map((o) => ({
      week_date: o.week_date,
      amount: o.amount,
    }))
  );

  return {
    year,
    generatedAt: getKstToday(),
    talentAvailable,
    students,
    groups,
    offering,
    weeks: weeksDesc,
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
