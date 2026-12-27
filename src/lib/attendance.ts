import type { AttendanceStatus, TalentLog } from "./types";

export type AttendanceDayStatus = "present" | "absent" | null;

export interface AttendanceDay {
  date: string;
  status: AttendanceDayStatus;
}

/**
 * 학생 1명의 연간 출석 통계.
 * 분모(eligibleWeeks)는 첫 방문일(first_visit_date)이 있으면 그 날짜 이후의 기록 주일만 셉니다.
 */
export interface StudentStat {
  studentId?: string;
  presentCount: number;
  absentCount: number;
  noRecordCount: number;
  /** 출석률 분모: 첫 방문일 이후의 기록 주수 (first_visit_date 없으면 전체 기록 주수) */
  eligibleWeeks: number;
  /** 해당 연도 전체 기록 주수 */
  totalWeeks: number;
  /** 첫 방문일 이전이라 분모에서 뺀 주수 */
  excludedWeeks: number;
  /** 0~100 정수, eligibleWeeks가 0이면 null ("-" 표시) */
  percentage: number | null;
  /** 분모에 들어간 주일별 출결 (최근 날짜 먼저) */
  history: AttendanceDay[];
}

/**
 * 주일 목록(최근 날짜 먼저 정렬)과 학생의 주일별 상태로 출석 통계를 계산합니다.
 * - firstVisitDate 가 있으면 week_date >= firstVisitDate 인 주만 분모(eligibleWeeks)에 포함
 * - firstVisitDate 가 없으면 전체 기록 주수를 분모로 사용
 */
export function computeStudentStat(
  weeksDesc: string[],
  statusMap: Record<string, AttendanceStatus> | null | undefined,
  firstVisitDate: string | null | undefined
): StudentStat {
  const visit = firstVisitDate?.trim() ? firstVisitDate.trim() : null;
  const eligibleDates = visit ? weeksDesc.filter((date) => date >= visit) : weeksDesc;

  const history: AttendanceDay[] = eligibleDates.map((date) => ({
    date,
    status: statusMap?.[date] ?? null,
  }));

  const presentCount = history.filter((h) => h.status === "present").length;
  const absentCount = history.filter((h) => h.status === "absent").length;
  const noRecordCount = history.filter((h) => h.status === null).length;
  const eligibleWeeks = history.length;
  const percentage =
    eligibleWeeks > 0 ? Math.round((presentCount / eligibleWeeks) * 100) : null;

  return {
    presentCount,
    absentCount,
    noRecordCount,
    eligibleWeeks,
    totalWeeks: weeksDesc.length,
    excludedWeeks: weeksDesc.length - eligibleWeeks,
    percentage,
    history,
  };
}

/** "88%" 또는 "-" */
export function formatRate(percentage: number | null | undefined): string {
  return percentage === null || percentage === undefined ? "-" : `${percentage}%`;
}

/** "88% (21/24)" 또는 "- (0/0)" */
export function formatRateWithCount(percentage: number | null, present: number, eligible: number): string {
  if (percentage === null) return `- (${present}/${eligible})`;
  return `${percentage}% (${present}/${eligible})`;
}

export function rateTextColor(percentage: number | null | undefined): string {
  if (percentage === null || percentage === undefined) return "text-stone-400";
  if (percentage >= 80) return "text-emerald-600";
  if (percentage >= 50) return "text-amber-600";
  return "text-rose-500";
}

export function rateBarColor(percentage: number | null | undefined): string {
  if (percentage === null || percentage === undefined) return "bg-stone-300";
  if (percentage >= 80) return "bg-emerald-400";
  if (percentage >= 50) return "bg-amber-400";
  return "bg-rose-400";
}

/** 출석률 평균: null(분모 0)은 제외하고 반올림. 계산할 값이 없으면 null */
export function averageRate(percentages: (number | null | undefined)[]): number | null {
  const values = percentages.filter((p): p is number => typeof p === "number");
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, p) => sum + p, 0) / values.length);
}

/** "+3", "-1", "0" */
export function formatSignedAmount(amount: number): string {
  if (amount > 0) return `+${amount}`;
  return String(amount);
}

/**
 * 해당 연도(YYYY-) talent_logs만 추린다. log_date는 "YYYY-MM-DD".
 * 출석 달란트(presentCount)는 해당 연도 출석만 세므로 추가 달란트도 같은 연도로 맞춰야 한다.
 */
export function filterTalentLogsByYear(
  logs: TalentLog[] | null | undefined,
  year: number
): TalentLog[] {
  const prefix = `${year}-`;
  return (logs ?? []).filter(
    (log) => typeof log.logDate === "string" && log.logDate.startsWith(prefix)
  );
}

/**
 * 추가 달란트 합계.
 * year를 넘기면 그 연도(log_date.startsWith("YYYY-")) 로그만 합산한다.
 */
export function sumTalentLogs(logs: TalentLog[] | null | undefined, year?: number): number {
  const target = year === undefined ? (logs ?? []) : filterTalentLogsByYear(logs, year);
  return target.reduce((sum, log) => sum + log.amount, 0);
}

/** 달란트 빠른 부여 버튼 */
export const QUICK_TALENT_AMOUNTS = [1, 2, 3, 5, -1] as const;

/** 달란트 사유 간편 칩 */
export const TALENT_REASON_CHIPS = [
  "성경암송",
  "전도/친구초청",
  "예배태도",
  "발표/퀴즈",
  "달란트 사용",
  "찬양",
  "정시출석",
  "행사",
] as const;
