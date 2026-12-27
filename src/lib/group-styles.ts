import type { GroupId } from "./types";

/**
 * 반 구분은 색 대신 반 코드(A~E, G, H, N, T)로 한다.
 * 모든 반이 같은 흰 카드 · 얇은 회색 테두리 · 진한 글씨 톤을 쓴다.
 */
const GROUP_STYLE = {
  color: "text-gray-900",
  bgColor: "bg-white",
  borderColor: "border-gray-200",
};

export const GROUP_STYLES: Record<
  GroupId,
  { color: string; bgColor: string; borderColor: string }
> = {
  A: GROUP_STYLE,
  B: GROUP_STYLE,
  C: GROUP_STYLE,
  D: GROUP_STYLE,
  E: GROUP_STYLE,
  G: GROUP_STYLE,
  H: GROUP_STYLE,
  N: GROUP_STYLE,
  TEACHER: GROUP_STYLE,
};

export function getGroupStyle(id: string) {
  return GROUP_STYLES[id as GroupId] ?? GROUP_STYLES.A;
}
