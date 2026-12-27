import type { VisitType } from "./types";

/** 방문 유형 3버튼 (방문 G · 신규 N 반 또는 visit_type이 있는 학생 편집에서 노출) */
export const VISIT_TYPE_OPTIONS: { value: VisitType; label: string }[] = [
  { value: "one_time", label: "1회 체험" },
  { value: "short_term", label: "단기 방문" },
  { value: "pending", label: "등록 대기" },
];

/** 단기 방문 종료 예정일 기본값 = 첫 방문일 + 14일 */
export const DEFAULT_SHORT_TERM_DAYS = 14;

/** DB의 visit_type 값을 허용된 3가지 값으로 정리 (그 밖의 값·null은 null) */
export function toVisitType(value: unknown): VisitType | null {
  return value === "one_time" || value === "short_term" || value === "pending"
    ? value
    : null;
}

/**
 * 단기 방문·1회 체험 학생은 평균 출석률(리포트 전체 평균 · 학년별/담임별 정규 명단 평균)에서 제외.
 * 등록 대기(pending)는 제외하지 않음.
 */
export function isExcludedFromAverage(
  visitType: VisitType | string | null | undefined
): boolean {
  return visitType === "one_time" || visitType === "short_term";
}

export type VisitBadgeKind = "one_time" | "short_term" | "ended" | "pending";

export interface VisitBadgeInfo {
  kind: VisitBadgeKind;
  label: string;
  className: string;
}

/** "2027-01-10" → "01/10" */
export function formatMonthDaySlash(dateStr: string): string {
  const [, m, d] = dateStr.split("-");
  if (!m || !d) return dateStr;
  return `${m.padStart(2, "0")}/${d.padStart(2, "0")}`;
}

/**
 * "YYYY-MM-DD" 형식의 실제 달력 날짜만 통과시키고 그 밖의 값(부분 입력·이상한 연도 등)은 null로 돌려요.
 * (date 입력칸을 직접 타이핑하다 생긴 깨진 값이 날짜 컬럼에 들어가지 않게)
 */
export function normalizeDateValue(value: string | null | undefined): string | null {
  if (!value) return null;
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const d = new Date(`${text}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10) === text ? text : null;
}

/**
 * 학생 행 · 상세 바텀시트 · 리포트에 붙는 방문 배지.
 * - one_time   → "1회 체험" (연하늘 칩)
 * - short_term → "단기 · ~MM/DD" (연살구 칩 · 종료 예정일이 오늘보다 지났으면 "기간 종료" 연로즈 칩)
 * - pending    → "등록 대기" (연라벤더 칩)
 * - null       → 배지 없음 (정규 학생)
 */
export function getVisitBadge(
  visitType: VisitType | string | null | undefined,
  visitEndDate: string | null | undefined,
  today?: string | null
): VisitBadgeInfo | null {
  const type = toVisitType(visitType);
  if (!type) return null;

  if (type === "one_time") {
    return {
      kind: "one_time",
      label: "1회 체험",
      className: "bg-[#EAF3F8] text-[#2F5E7A] ring-[#CFE2EE]",
    };
  }
  if (type === "pending") {
    return {
      kind: "pending",
      label: "등록 대기",
      className: "bg-[#F4F2F8] text-[#4E4270] ring-[#DFD8EA]",
    };
  }

  const end = visitEndDate?.trim() || null;
  if (end && today && end < today) {
    return {
      kind: "ended",
      label: "기간 종료",
      className: "bg-[#FAEEF1] text-[#8A4457] ring-[#EBD6DC]",
    };
  }
  return {
    kind: "short_term",
    label: end ? `단기 · ~${formatMonthDaySlash(end)}` : "단기 방문",
    className: "bg-[#FCF1E3] text-[#8A5A2B] ring-[#F0DEC4]",
  };
}

/** 리포트 표·엑셀용 한 줄 표기 (배지 + 메모). 없으면 빈 문자열 */
export function formatVisitInfoText(
  visitType: VisitType | string | null | undefined,
  visitEndDate: string | null | undefined,
  note: string | null | undefined,
  today?: string | null
): string {
  const badge = getVisitBadge(visitType, visitEndDate, today);
  const parts: string[] = [];
  if (badge) parts.push(badge.label);
  if (note?.trim()) parts.push(note.trim());
  return parts.join(" · ");
}
