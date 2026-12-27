import { groupOrderIndex, groupShortLabel } from "./groups";

/**
 * 주일 출석 요약(복사용) 데이터.
 * - 학생 = 기등록(A~E 정규반) + 방문(G 방문반 · N 신규반) 출석 인원
 * - 교사 = 활성 교사(TEACHER 반) 중 출석 인원
 * - Alumni(H, OB) · 참관 · 게스트 칸은 넣지 않는다 (교회로 넘기는 통계는 학생/교사 수)
 */
export interface WeeklyAttendanceSummaryDetail {
  weekDate: string;
  regularPresent: number;
  visitorPresent: number;
  teacherPresent: number;
  /** 반별 출석: A~E는 항상, G/N 등은 활성 학생이 있거나 출석이 있을 때만 */
  byGroup: { groupId: string; present: number }[];
  hasRecords: boolean;
}

export const REGULAR_SUMMARY_GROUP_IDS = ["A", "B", "C", "D", "E"] as const;
export const VISITOR_SUMMARY_GROUP_IDS = ["G", "N"] as const;

export function emptyAttendanceSummary(weekDate: string): WeeklyAttendanceSummaryDetail {
  return {
    weekDate,
    regularPresent: 0,
    visitorPresent: 0,
    teacherPresent: 0,
    byGroup: REGULAR_SUMMARY_GROUP_IDS.map((groupId) => ({ groupId, present: 0 })),
    hasRecords: false,
  };
}

/**
 * 복사용 한 줄 문구.
 * 예: `12/27 주일 출석 / 학생 44 (기등록 42 · 방문 2 | A11·B8·C6·D9·E8·G2) / 교사 10`
 */
export function formatAttendanceSummaryText(detail: WeeklyAttendanceSummaryDetail): string {
  const [, month, day] = detail.weekDate.split("-");
  const mmdd = `${Number(month)}/${Number(day)}`;
  const studentTotal = detail.regularPresent + detail.visitorPresent;
  const breakdown = detail.byGroup
    .map((g) => `${g.groupId}${g.present}`)
    .join("·");
  return `${mmdd} 주일 출석 / 학생 ${studentTotal} (기등록 ${detail.regularPresent} · 방문 ${detail.visitorPresent} | ${breakdown}) / 교사 ${detail.teacherPresent}`;
}

/**
 * 한 반의 출석을 저장한 직후(로컬 상태 기준) 복사 문구를 맞도록 요약을 보정한다.
 * - A~E: 기등록 합계와 반별 숫자 갱신
 * - G/N: 방문 합계와 반별 숫자 갱신(반별 목록에 없으면 추가)
 * - TEACHER: 교사 출석 갱신
 */
export function adjustSummaryForGroup(
  detail: WeeklyAttendanceSummaryDetail,
  groupId: string,
  presentCount: number
): WeeklyAttendanceSummaryDetail {
  const gid = groupId.toUpperCase();
  const byGroup = detail.byGroup.map((g) =>
    g.groupId === gid ? { ...g, present: presentCount } : g
  );

  if ((REGULAR_SUMMARY_GROUP_IDS as readonly string[]).includes(gid)) {
    const regularPresent = byGroup
      .filter((g) => (REGULAR_SUMMARY_GROUP_IDS as readonly string[]).includes(g.groupId))
      .reduce((sum, g) => sum + g.present, 0);
    return { ...detail, byGroup, regularPresent, hasRecords: true };
  }

  if (gid === "TEACHER") {
    return { ...detail, byGroup, teacherPresent: presentCount, hasRecords: true };
  }

  if (gid === "H") {
    // Alumni(OB)는 학생 집계에서 제외
    return { ...detail, byGroup, hasRecords: true };
  }

  if (!byGroup.some((g) => g.groupId === gid)) {
    byGroup.push({ groupId: gid, present: presentCount });
    byGroup.sort((a, b) => groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId));
  }
  const visitorPresent = byGroup
    .filter(
      (g) =>
        !(REGULAR_SUMMARY_GROUP_IDS as readonly string[]).includes(g.groupId) && g.groupId !== "H"
    )
    .reduce((sum, g) => sum + g.present, 0);
  return { ...detail, byGroup, visitorPresent, hasRecords: true };
}

/** 목록에 쓸 반 이름 (예: "G반(방문)") */
export function summaryGroupLabel(groupId: string): string {
  return groupShortLabel(groupId);
}
