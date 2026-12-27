/** 반 표시 순서 (리포트·요약 정렬에 사용) */
export const GROUP_ORDER = ["A", "B", "C", "D", "E", "G", "H", "N", "TEACHER"] as const;

/** 리포트 '학년별 정리 / 담임별 정리'에 포함하는 반 (정규 A~E + 방문 G) */
export const ACADEMIC_GROUP_IDS = ["A", "B", "C", "D", "E", "G"] as const;

/** 정규반 (A~E) — 방문 G·신규 N 반에서 이 반으로 이동하면 '정규 학생 전환(방문 유형 비우기)' 선택 */
export const REGULAR_GROUP_IDS = ["A", "B", "C", "D", "E"] as const;

export function isRegularGroup(id: string | null | undefined): boolean {
  return Boolean(id) && (REGULAR_GROUP_IDS as readonly string[]).includes(id as string);
}

/** 방문·신규 반 — Add 모달에서 방문 유형 3버튼을 노출 */
export function isVisitorGroup(id: string | null | undefined): boolean {
  return id === "G" || id === "N";
}

export function groupOrderIndex(id: string): number {
  const index = (GROUP_ORDER as readonly string[]).indexOf(id);
  return index === -1 ? 90 : index;
}

export function isTeacherGroup(id: string | null | undefined): boolean {
  return id === "TEACHER";
}

export function isAcademicGroup(id: string | null | undefined): boolean {
  return Boolean(id) && (ACADEMIC_GROUP_IDS as readonly string[]).includes(id as string);
}

/** 반 짧은 이름: A~E → "A반", G → "G반(방문)", H → "H반(Alumni)", N → "N반(신규)" */
export function groupShortLabel(id: string): string {
  if (/^[A-F]$/.test(id)) return `${id}반`;
  switch (id) {
    case "G":
      return "G반(방문)";
    case "H":
      return "H반(Alumni)";
    case "N":
      return "N반(신규)";
    case "TEACHER":
      return "교사";
    default:
      return id;
  }
}

/** "반 / 담임" 한 칸에 표시할 문자열 */
export function groupTeacherLabel(id: string, teacher: string | null | undefined): string {
  const short = groupShortLabel(id);
  const t = teacher?.trim();
  return t ? `${short} / ${t}` : short;
}
