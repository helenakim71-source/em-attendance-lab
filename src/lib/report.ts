import type { TalentLog, VisitType } from "./types";
import type { AttendanceDay } from "./attendance";
import { averageRate } from "./attendance";
import {
  BASE_GRADE_YEAR,
  gradeNumberForYear,
  koreanGradeLabelForYear,
  normalizeGrade,
} from "./grades";
import {
  REGULAR_GROUP_IDS,
  groupOrderIndex,
  groupShortLabel,
  isRegularGroup,
} from "./groups";
import { isExcludedFromAverage } from "./visitors";
import { getTeacherForYear } from "./teachersByYear";

/** /report 명단·헌금 탭과 엑셀 다운로드가 함께 쓰는 학생 1명의 리포트 행 */
export interface ReportStudentRow {
  id: string;
  /** DB 원본 이름 */
  rawName: string;
  /** 화면·리포트·엑셀 표시용 이름 (한글 이름이면 영문 병기 제거) */
  displayName: string;
  groupId: string;
  groupName: string;
  groupShort: string;
  teacher: string | null;
  gradeRaw: string | null;
  gradeValue: string | null;
  /** 보고 있는 연도(year) 기준 보정된 학년 숫자 (DB 2027 기준 + (year-2027)). K=0, 1st=1 ... 9th=9, 10+=10, 취학 전은 음수, 못 알아보면 null */
  gradeNumber: number | null;
  /** 보고 있는 연도 기준 학년 이름: "2학년" / "Kinder" / "미취학" / "10학년 이상" / "" */
  gradeLabel: string;
  firstVisitDate: string | null;
  /** 생년월일 (YYYY-MM-DD, 없으면 null) */
  dob: string | null;
  /** 연락처 (상세 시트 표시용) */
  contactInfo: string | null;
  /** 방문 유형 (one_time · short_term · pending · null=정규) */
  visitType: VisitType | null;
  visitEndDate: string | null;
  note: string | null;
  presentCount: number;
  absentCount: number;
  noRecordCount: number;
  eligibleWeeks: number;
  totalWeeks: number;
  excludedWeeks: number;
  percentage: number | null;
  history: AttendanceDay[];
  /** 출석 달란트 = 해당 연도 present 횟수 × 1 */
  attendanceTalent: number;
  /** 추가 달란트 = talent_logs.amount 합계 (음수 포함) */
  extraTalent: number;
  /** 총 달란트 = 출석 달란트 + 추가 달란트 */
  totalTalent: number;
  talentLogs: TalentLog[];
}

export interface OfferingMonthRow {
  /** "2026-01" */
  month: string;
  monthLabel: string;
  /** 주간 평균 출석 인원 (학생+교사 Total의 월 평균, 정수). 기록 없으면 null */
  avgAttendance: number | null;
  /** 월별 헌금 합계 (원). 기록 없으면 null */
  offering: number | null;
  offeringWeeks: number;
  attendanceWeeks: number;
}

export interface OfferingWeekRow {
  weekDate: string;
  weekNo: number;
  studentPresent: number | null;
  studentTotal: number | null;
  teacherPresent: number | null;
  teacherTotal: number | null;
  totalPresent: number | null;
  /** 헌금 기록이 없는 주는 null */
  offering: number | null;
  /** 헌금 메모 (없으면 null) */
  note: string | null;
}

export interface OfferingSummary {
  year: number;
  months: OfferingMonthRow[];
  weeks: OfferingWeekRow[];
  totalOffering: number;
  /** 헌금 기록이 있는 달 수 */
  offeringMonthCount: number;
  /** 헌금 기록이 있는 달만의 월평균 (기록 없는 달 제외) */
  offeringMonthAvg: number | null;
  offeringWeekCount: number;
  attendanceWeekCount: number;
  /** 주간 평균 출석 인원 (출석 기록이 있는 주의 Total 평균, 소수 1자리) */
  weeklyAvgAttendance: number | null;
  rangeStart: string | null;
  rangeEnd: string | null;
}

export interface ReportData {
  year: number;
  /** 데이터 기준일 (KST 오늘, YYYY-MM-DD) */
  generatedAt: string;
  /** 반 편성 기준 — "snapshot"(그 해 마지막 출석 group_id) | "current"(현재 students.group_id) */
  rosterBasis: "snapshot" | "current";
  /** talent_logs 테이블 사용 가능 여부 (없으면 false, 달란트 0으로 표시) */
  talentAvailable: boolean;
  /** 정규 반 A~E 활성 학생만 (통계·비율·명단 기준) */
  students: ReportStudentRow[];
  /** G(방문)·N(신규) 활성 학생 — 통계·비율에서 제외, 엑셀 '방문·단기 참고' 시트용 */
  visitorStudents: ReportStudentRow[];
  /** 정규 반 담임 이름 — 보고 있는 연도(year) 기준(teachersByYear 우선, 없으면 라이브 groups.teacher) */
  groupTeachers: Record<string, string | null>;
  offering: OfferingSummary;
  /** 해당 연도 출석 기록 주일 (최근 날짜 먼저) */
  weeks: string[];
  /** 새친구(G 방문·N 신규) 체크리스트 요약 — 홈/리포트 상단 배지용 */
  newFriends: NewFriendSummary;
}

/** 새친구 체크리스트 알림 항목 */
export interface NewFriendItem {
  id: string;
  name: string;
  groupId: string;
}

export interface NewFriendSummary {
  /** G(방문)·N(신규) 반 활성 학생 수 */
  total: number;
  missingContact: NewFriendItem[];
  notInvited: NewFriendItem[];
}

/**
 * 연도 선택 칩 후보: DB에 기록이 있는 연도 + 현재 연도 + 지금 보고 있는 연도.
 * includeNextYear(12월 미리보기)면 내년도 함께 넣는다.
 */
export function buildYearOptions(
  recordedYears: number[],
  currentYear: number,
  selectedYear?: number | null,
  includeNextYear = false
): number[] {
  const set = new Set<number>(recordedYears);
  set.add(currentYear);
  if (selectedYear !== undefined && selectedYear !== null) set.add(selectedYear);
  if (includeNextYear) set.add(currentYear + 1);
  return Array.from(set).sort((a, b) => a - b);
}

/** 타임머신 집계 기준 연도 — 이 해와 그 이전은 '그 해 마지막 출석 group_id' 스냅샷으로 반을 정해요. */
export const SNAPSHOT_ROSTER_YEAR = 2026;

/**
 * 연도별 타임머신 집계 여부.
 * - 과거 연도(year < 올해 KST) 또는 기준 연도(2026): 그 해 attendance_records의
 *   학생별 마지막 정규반(A~E) group_id를 그 해의 소속 반으로 사용.
 * - 그 이후(2027 등): 현재 students.group_id 사용.
 * 2028년에 2027년을 조회할 때도 year < 올해 이므로 같은 스냅샷 규칙이 자동 적용돼요.
 */
export function usesYearEndRoster(year: number, currentYear: number): boolean {
  return year < currentYear || year <= SNAPSHOT_ROSTER_YEAR;
}

/**
 * 학년별 리포트 대상: 정규 반 A~E의 보고 연도 기준 1~6학년만.
 * G반(방문)·H반(Alumni)·N반(신규)은 포함하지 않는다.
 * 단, 1회 체험(one_time)·단기 방문(short_term) 학생은 명단·평균 계산에서 자동 제외.
 */
export function isIncludedInAcademicReport(row: ReportStudentRow): boolean {
  const grade = row.gradeNumber;
  return (
    isRegularGroup(row.groupId) &&
    grade !== null &&
    grade >= 1 &&
    grade <= 6 &&
    !isExcludedFromAverage(row.visitType)
  );
}

/** 출석률 평균 계산에서 단기·1회 방문을 뺀 목록 (등록 대기·정규는 포함) */
export function filterForAverage(rows: ReportStudentRow[]): ReportStudentRow[] {
  return rows.filter((r) => !isExcludedFromAverage(r.visitType));
}

function compareName(a: ReportStudentRow, b: ReportStudentRow): number {
  return a.displayName.localeCompare(b.displayName, "ko");
}

function compareGroup(a: ReportStudentRow, b: ReportStudentRow): number {
  return groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId);
}

function compareGrade(a: ReportStudentRow, b: ReportStudentRow): number {
  const ga = a.gradeNumber ?? 99;
  const gb = b.gradeNumber ?? 99;
  return ga - gb;
}

/** 학년 → 반 → 이름 순 */
export function sortByGrade(rows: ReportStudentRow[]): ReportStudentRow[] {
  return [...rows].sort((a, b) => compareGrade(a, b) || compareGroup(a, b) || compareName(a, b));
}

export interface GradeSummaryRow {
  grade: number;
  label: string;
  count: number;
  avgPct: number | null;
  totalTalent: number;
}

/** 학년별 요약 (1~6학년 · 정규 반 A~E만) */
export function buildGradeSummary(students: ReportStudentRow[]): GradeSummaryRow[] {
  const regular = students.filter((s) => isRegularGroup(s.groupId));
  return [1, 2, 3, 4, 5, 6].map((grade) => {
    const rows = regular.filter((s) => s.gradeNumber === grade);
    return {
      grade,
      label: `${grade}학년`,
      count: rows.length,
      avgPct: averageRate(filterForAverage(rows).map((r) => r.percentage)),
      totalTalent: rows.reduce((sum, r) => sum + r.totalTalent, 0),
    };
  });
}

export interface GroupSummaryRow {
  groupId: string;
  /** "A반" */
  label: string;
  teacher: string | null;
  count: number;
  avgPct: number | null;
  totalTalent: number;
}

/**
 * 반별 요약 (A~E 정규 반) — 인원·담임·평균 출석률·달란트 합계.
 * year를 넘기면 담임은 그 연도의 기록(teachersByYear: 연도 중 변경 "홍길동 → 이영희" 포함)을 먼저 보고,
 * 등록되지 않은 연도는 라이브 groups.teacher(groupTeachers)로 fallback 해요.
 */
export function buildGroupSummary(
  students: ReportStudentRow[],
  groupTeachers: Record<string, string | null> = {},
  year?: number
): GroupSummaryRow[] {
  const regular = students.filter((s) => isRegularGroup(s.groupId));
  return REGULAR_GROUP_IDS.map((groupId) => {
    const rows = regular.filter((s) => s.groupId === groupId);
    const fallback = rows[0]?.teacher ?? groupTeachers[groupId] ?? null;
    return {
      groupId,
      label: groupShortLabel(groupId),
      teacher: year !== undefined ? getTeacherForYear(year, groupId, fallback) : fallback,
      count: rows.length,
      avgPct: averageRate(filterForAverage(rows).map((r) => r.percentage)),
      totalTalent: rows.reduce((sum, r) => sum + r.totalTalent, 0),
    };
  });
}

export interface RateOverallSummary {
  avgPct: number | null;
  count: number;
  /** 단기·1회 방문으로 평균에서 빠진 정규반 학생 수 */
  excludedCount: number;
}

/** 출석률 전체 평균 — 정규 반(A~E)만 계산 (G·H·N 등 비정규 반 제외) */
export function buildRegularRateOverall(students: ReportStudentRow[]): RateOverallSummary {
  const regular = students.filter((s) => isRegularGroup(s.groupId));
  const counted = filterForAverage(regular);
  return {
    avgPct: averageRate(counted.map((r) => r.percentage)),
    count: counted.length,
    excludedCount: regular.length - counted.length,
  };
}

export type RateSortKey = "name" | "rateDesc" | "rateAsc" | "talent";

export const RATE_SORT_OPTIONS: { value: RateSortKey; label: string }[] = [
  { value: "name", label: "이름순" },
  { value: "rateDesc", label: "출석률 높은 순" },
  { value: "rateAsc", label: "출석률 낮은 순" },
  { value: "talent", label: "달란트순" },
];

/** 명단 정렬 — 이름순 · 출석률 높은순 · 출석률 낮은순 · 달란트순 */
export function sortReportRows(
  students: ReportStudentRow[],
  sort: RateSortKey = "name"
): ReportStudentRow[] {
  const byRateDesc = (a: ReportStudentRow, b: ReportStudentRow) => {
    if (a.percentage === null && b.percentage === null) return 0;
    if (a.percentage === null) return 1;
    if (b.percentage === null) return -1;
    return b.percentage - a.percentage;
  };

  const sorted = [...students];
  switch (sort) {
    case "rateAsc": {
      sorted.sort((a, b) => {
        if (a.percentage === null && b.percentage === null) return 0;
        if (a.percentage === null) return 1;
        if (b.percentage === null) return -1;
        const diff = a.percentage - b.percentage;
        return diff !== 0 ? diff : compareName(a, b);
      });
      break;
    }
    case "talent":
      sorted.sort((a, b) => b.totalTalent - a.totalTalent || compareName(a, b));
      break;
    case "rateDesc":
      sorted.sort(
        (a, b) =>
          byRateDesc(a, b) || b.presentCount - a.presentCount || compareName(a, b)
      );
      break;
    case "name":
    default:
      sorted.sort(compareName);
      break;
  }
  return sorted;
}

/**
 * 리포트 명단 탭: 반 필터(groupId) · 학년 필터(grade) · 정렬.
 * groupId "ALL"/null = 전체, grade null = 전체.
 */
export function filterRosterRows(
  students: ReportStudentRow[],
  options: { groupId?: string | null; grade?: number | null; sort?: RateSortKey } = {}
): ReportStudentRow[] {
  const groupId =
    options.groupId && options.groupId !== "ALL" ? options.groupId : null;
  const grade = typeof options.grade === "number" ? options.grade : null;
  const filtered = students.filter((s) => {
    if (groupId && s.groupId !== groupId) return false;
    if (grade !== null && s.gradeNumber !== grade) return false;
    return true;
  });
  return sortReportRows(filtered, options.sort ?? "name");
}

/** 출석률 높은 순 정렬 (엑셀 '학생별 출석률' 시트용) */
export function sortByRateDesc(students: ReportStudentRow[]): ReportStudentRow[] {
  return sortReportRows(students, "rateDesc");
}

export function gradeValueAndLabel(
  gradeRaw: string | null,
  year: number = BASE_GRADE_YEAR
): {
  gradeValue: string | null;
  gradeNumber: number | null;
  gradeLabel: string;
} {
  return {
    gradeValue: normalizeGrade(gradeRaw),
    gradeNumber: gradeNumberForYear(gradeRaw, year),
    gradeLabel: koreanGradeLabelForYear(gradeRaw, year),
  };
}

export interface OfferingAverages {
  studentAvg: number | null;
  teacherAvg: number | null;
  totalAvg: number | null;
  /** 월별 주간 평균 출석의 평균 (기록 있는 달만) */
  monthlyAvgAttendance: number | null;
}

/** 주별 평균(학생·교사·Total)과 월별 주간 평균의 평균 — 출석 기록이 있는 주/달만 */
export function offeringAverages(offering: OfferingSummary): OfferingAverages {
  const attWeeks = offering.weeks.filter((w) => w.totalPresent !== null);
  const round1 = (value: number) => Math.round(value * 10) / 10;
  const avgOf = (pick: (w: OfferingWeekRow) => number | null): number | null =>
    attWeeks.length > 0
      ? round1(attWeeks.reduce((sum, w) => sum + (pick(w) ?? 0), 0) / attWeeks.length)
      : null;
  const monthAtt = offering.months.filter((m) => m.avgAttendance !== null);
  return {
    studentAvg: avgOf((w) => w.studentPresent),
    teacherAvg: avgOf((w) => w.teacherPresent),
    totalAvg: offering.weeklyAvgAttendance,
    monthlyAvgAttendance:
      monthAtt.length > 0
        ? round1(monthAtt.reduce((sum, m) => sum + (m.avgAttendance ?? 0), 0) / monthAtt.length)
        : null,
  };
}
