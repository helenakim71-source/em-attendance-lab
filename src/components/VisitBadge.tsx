import { getVisitBadge } from "@/lib/visitors";
import type { VisitType } from "@/lib/types";

/** 학생 행·상세 시트·리포트에 붙는 방문 유형 배지 (1회 체험 · 단기 · ~MM/DD · 기간 종료 · 등록 대기) */
export function VisitBadge({
  visitType,
  visitEndDate,
  today,
  className = "",
}: {
  visitType: VisitType | string | null | undefined;
  visitEndDate: string | null | undefined;
  today?: string | null;
  className?: string;
}) {
  const badge = getVisitBadge(visitType, visitEndDate, today);
  if (!badge) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${badge.className} ${className}`}
    >
      {badge.label}
    </span>
  );
}
