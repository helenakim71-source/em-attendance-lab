import type { TalentLog, VisitType } from "./types";
import type { AttendanceDay } from "./attendance";
import { averageRate } from "./attendance";
import { gradeNumber, isElementaryGrade, koreanGradeLabel, normalizeGrade } from "./grades";
import { ACADEMIC_GROUP_IDS, groupOrderIndex, groupShortLabel } from "./groups";
import { isExcludedFromAverage } from "./visitors";

/** /report 4개 탭과 엑셀 다운로드가 함께 쓰는 학생 1명의 리포트 행 */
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
  /** K=0, 1st=1 ... 9th=9, 10+=10, 못 알아보면 null */
  gradeNumber: number | null;
  /** "2학년" / "Kinder" / "10학년 이상" / "" */
  gradeLabel: string;
  firstVisitDate: string | null;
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

export interface ReportGroupSummary {
  id: string;
  name: string;
  short: string;
  teacher: string | null;
  sortOrder: number;
  /** 활성 학생 수 (교사 제외) */
  activeStudents: number;
  /** 학년별·담임별 리포트 대상(1~6학년 · A~E/G) 인원 */
  includedCount: number;
  /** 학년별·담임별 리포트 대상 평균 출석률 */
  includedAvgPct: number | null;
  /** 반 전체 활성 학생 평균 출석률 (출석률 탭 요약 카드) */
  allAvgPct: number | null;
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
  /** talent_logs 테이블 사용 가능 여부 (없으면 false, 달란트 0으로 표시) */
  talentAvailable: boolean;
  /** 활성 학생 전원 (교사 제외, 65명) */
  students: ReportStudentRow[];
  /** groups 테이블 기준 반 목록 (교사 반 포함) */
  groups: ReportGroupSummary[];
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

/**
 * 학년별·담임별 정리 대상: A~E 정규반 + G 방문반의 1~6학년만.
 * 단, 1회 체험(one_time)·단기 방문(short_term) 학생은 정규 명단·평균 계산에서 자동 제외.
 */
export function isIncludedInAcademicReport(row: ReportStudentRow): boolean {
  return (
    (ACADEMIC_GROUP_IDS as readonly string[]).includes(row.groupId) &&
    isElementaryGrade(row.gradeRaw) &&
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

/** 반 → 학년 → 이름 순 */
export function sortByGroup(rows: ReportStudentRow[]): ReportStudentRow[] {
  return [...rows].sort((a, b) => compareGroup(a, b) || compareGrade(a, b) || compareName(a, b));
}

export interface GradeSummaryRow {
  grade: number;
  label: string;
  count: number;
  avgPct: number | null;
  totalTalent: number;
}

/** 학년별 요약 (1~6학년) */
export function buildGradeSummary(students: ReportStudentRow[]): GradeSummaryRow[] {
  const included = students.filter(isIncludedInAcademicReport);
  return [1, 2, 3, 4, 5, 6].map((grade) => {
    const rows = included.filter((s) => s.gradeNumber === grade);
    return {
      grade,
      label: `${grade}학년`,
      count: rows.length,
      avgPct: averageRate(rows.map((r) => r.percentage)),
      totalTalent: rows.reduce((sum, r) => sum + r.totalTalent, 0),
    };
  });
}

export interface GroupReportSummaryRow {
  groupId: string;
  short: string;
  teacher: string | null;
  count: number;
  avgPct: number | null;
  totalTalent: number;
}

/** 담임별 요약 (A~E + G 방문반, 1~6학년 대상 기준) */
export function buildAcademicGroupSummary(students: ReportStudentRow[]): GroupReportSummaryRow[] {
  const included = students.filter(isIncludedInAcademicReport);
  return ACADEMIC_GROUP_IDS.map((groupId) => {
    const rows = included.filter((s) => s.groupId === groupId);
    return {
      groupId,
      short: groupShortLabel(groupId),
      teacher: rows[0]?.teacher ?? null,
      count: rows.length,
      avgPct: averageRate(rows.map((r) => r.percentage)),
      totalTalent: rows.reduce((sum, r) => sum + r.totalTalent, 0),
    };
  });
}

export interface RateGroupSummaryRow {
  groupId: string;
  short: string;
  teacher: string | null;
  count: number;
  avgPct: number | null;
}

/** 출석률 탭 그룹별 평균 요약 (활성 학생이 있는 반: A~E, G, H ...) */
export function buildRateGroupSummary(students: ReportStudentRow[]): RateGroupSummaryRow[] {
  const groupIds = Array.from(new Set(students.map((s) => s.groupId))).sort(
    (a, b) => groupOrderIndex(a) - groupOrderIndex(b)
  );
  return groupIds.map((groupId) => {
    const rows = students.filter((s) => s.groupId === groupId);
    return {
      groupId,
      short: groupShortLabel(groupId),
      teacher: rows[0]?.teacher ?? null,
      count: rows.length,
      avgPct: averageRate(rows.map((r) => r.percentage)),
    };
  });
}

export type RateSortKey = "rateDesc" | "rateAsc" | "name" | "talent";

export const RATE_SORT_OPTIONS: { value: RateSortKey; label: string }[] = [
  { value: "rateDesc", label: "출석률 높은 순" },
  { value: "rateAsc", label: "출석률 낮은 순" },
  { value: "name", label: "이름순" },
  { value: "talent", label: "달란트순" },
];

/** 출석률 탭: 검색·반 필터·정렬 */
export function filterAndSortRateRows(
  students: ReportStudentRow[],
  options: { groupId?: string | null; query?: string; sort?: RateSortKey }
): ReportStudentRow[] {
  const groupId = options.groupId && options.groupId !== "ALL" ? options.groupId : null;
  const query = (options.query ?? "").trim().toLowerCase();
  const sort = options.sort ?? "rateDesc";

  const filtered = students.filter((s) => {
    if (groupId && s.groupId !== groupId) return false;
    if (!query) return true;
    return (
      s.displayName.toLowerCase().includes(query) ||
      s.rawName.toLowerCase().includes(query) ||
      s.groupShort.toLowerCase().includes(query)
    );
  });

  const byRateDesc = (a: ReportStudentRow, b: ReportStudentRow) => {
    if (a.percentage === null && b.percentage === null) return 0;
    if (a.percentage === null) return 1;
    if (b.percentage === null) return -1;
    return b.percentage - a.percentage;
  };

  const sorted = [...filtered];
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
    case "name":
      sorted.sort(compareName);
      break;
    case "talent":
      sorted.sort((a, b) => b.totalTalent - a.totalTalent || compareName(a, b));
      break;
    case "rateDesc":
    default:
      sorted.sort(
        (a, b) =>
          byRateDesc(a, b) || b.presentCount - a.presentCount || compareName(a, b)
      );
      break;
  }
  return sorted;
}

/** 출석률 높은 순 정렬 (엑셀 '출석률' 시트용) */
export function sortByRateDesc(students: ReportStudentRow[]): ReportStudentRow[] {
  return filterAndSortRateRows(students, { sort: "rateDesc" });
}

export function gradeValueAndLabel(gradeRaw: string | null): {
  gradeValue: string | null;
  gradeNumber: number | null;
  gradeLabel: string;
} {
  return {
    gradeValue: normalizeGrade(gradeRaw),
    gradeNumber: gradeNumber(gradeRaw),
    gradeLabel: koreanGradeLabel(gradeRaw),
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
