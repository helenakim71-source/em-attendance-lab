/**
 * 연도별 정규반(A~E) 담임 기록 — SQL/DB 변경 없이 코드에서만 관리해요.
 *
 * - 리포트(반별 카드 · 엑셀 '명단' 시트의 담임 열)는 보고 있는 연도(year)의 담임을 여기서 먼저 찾아요.
 * - 연도 중 담임이 바뀐 반은 "홍길동 → 이영희"처럼 화살표 문자열로 그대로 적으면
 *   화면·엑셀에 그 문구가 그대로 표시돼요 (예: 2027: { B: "조영은 → 이영희" }).
 * - 여기에 등록되지 않은 연도(미래 연도 등)나 반은 라이브 groups.teacher 값으로 fallback 해요.
 */
export type TeacherMapByGroup = Partial<Record<string, string>>;

export const TEACHERS_BY_YEAR: Record<number, TeacherMapByGroup> = {
  2026: {
    A: "이윤정",
    B: "조영은",
    C: "양수미",
    D: "이영수",
    E: "김영인",
  },
};

/**
 * 보고 있는 연도(year)의 반 담임 이름.
 * 1) TEACHERS_BY_YEAR[year][groupId]에 값이 있으면 그대로 ("홍길동 → 이영희" 포함)
 * 2) 없으면 라이브 groups.teacher (fallback)
 * 3) 둘 다 없으면 null
 */
export function getTeacherForYear(
  year: number | null | undefined,
  groupId: string,
  fallback?: string | null
): string | null {
  if (typeof year === "number" && Number.isFinite(year)) {
    const recorded = TEACHERS_BY_YEAR[year]?.[groupId];
    if (recorded && recorded.trim()) return recorded.trim();
  }
  const live = fallback?.trim();
  return live ? live : null;
}

/** 해당 연도의 담임 기록이 하나라도 등록돼 있는지 */
export function hasTeacherRecordForYear(year: number): boolean {
  const map = TEACHERS_BY_YEAR[year];
  return Boolean(map && Object.values(map).some((v) => Boolean(v && v.trim())));
}
