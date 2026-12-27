import type { GroupId } from "./types";

/**
 * 반 구분 파스텔 틴트 — 히어로 버터 옐로우와 같은 고명도·저채도(뮤트 파스텔)로 통일.
 * 5개 반이 나란히 놓여도 한 브랜드처럼 조화롭고, 눈이 아프지 않은 은은한 색.
 * - A: 소프트 더스티 블루   (#F1F5F9 / #D8E2EC / #2C4A6E)
 * - B: 소프트 세이지        (#F2F7F4 / #D5E4DB / #2F5943)
 * - C: 소프트 버터·피치     (#FDF5EA / #EBDAC2 / #7A5328)
 * - D: 소프트 더스티 로즈   (#FAF2F4 / #EAD6DC / #784052)
 * - E: 소프트 라벤더        (#F5F2F9 / #DFD8EA / #4E4270)
 * - G/N/H: 따뜻한 아이보리  (#F7F6F2 / #E4E1D8 / #545149)
 * - Teachers: 소프트 슬레이트 (#F3F4F6 / #DDE1E6 / #3C4452)
 */
export interface GroupStyle {
  color: string;
  bgColor: string;
  borderColor: string;
}

const SOFT_BLUE: GroupStyle = {
  color: "text-[#2C4A6E]",
  bgColor: "bg-[#F1F5F9]",
  borderColor: "border-[#D8E2EC]",
};
const SOFT_SAGE: GroupStyle = {
  color: "text-[#2F5943]",
  bgColor: "bg-[#F2F7F4]",
  borderColor: "border-[#D5E4DB]",
};
const SOFT_BUTTER: GroupStyle = {
  color: "text-[#7A5328]",
  bgColor: "bg-[#FDF5EA]",
  borderColor: "border-[#EBDAC2]",
};
const SOFT_ROSE: GroupStyle = {
  color: "text-[#784052]",
  bgColor: "bg-[#FAF2F4]",
  borderColor: "border-[#EAD6DC]",
};
const SOFT_LAVENDER: GroupStyle = {
  color: "text-[#4E4270]",
  bgColor: "bg-[#F5F2F9]",
  borderColor: "border-[#DFD8EA]",
};
const SOFT_IVORY: GroupStyle = {
  color: "text-[#545149]",
  bgColor: "bg-[#F7F6F2]",
  borderColor: "border-[#E4E1D8]",
};
const SOFT_SLATE: GroupStyle = {
  color: "text-[#3C4452]",
  bgColor: "bg-[#F3F4F6]",
  borderColor: "border-[#DDE1E6]",
};

export const GROUP_STYLES: Record<GroupId, GroupStyle> = {
  A: SOFT_BLUE,
  B: SOFT_SAGE,
  C: SOFT_BUTTER,
  D: SOFT_ROSE,
  E: SOFT_LAVENDER,
  G: SOFT_IVORY,
  H: SOFT_IVORY,
  N: SOFT_IVORY,
  TEACHER: SOFT_SLATE,
};

export function getGroupStyle(id: string): GroupStyle {
  return GROUP_STYLES[id as GroupId] ?? GROUP_STYLES.A;
}
