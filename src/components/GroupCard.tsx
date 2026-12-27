import Link from "next/link";
import type { Group } from "@/lib/types";

export function GroupCard({
  group,
  isCompleted,
}: {
  group: Group;
  isCompleted: boolean;
}) {
  const isTeacherGroup = group.id === "TEACHER";
  const countLabel = isTeacherGroup
    ? `교사 ${group.studentCount}명`
    : `${group.studentCount}명`;

  return (
    <Link
      href={`/groups/${group.id}`}
      className="group block rounded-2xl border border-gray-200 bg-white p-4 transition-colors hover:border-gray-300 hover:bg-gray-50/60 active:bg-gray-50"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-base font-bold text-gray-900">
          {group.badgeLabel}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {/* 완료/대기 칩 — 꼭 필요한 완료 상태만 작은 초록 점 */}
          {isCompleted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 ring-1 ring-gray-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              완료
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-gray-500 ring-1 ring-gray-200">
              <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
              대기
            </span>
          )}
          <span className="whitespace-nowrap rounded-full bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-500 ring-1 ring-gray-200">
            {countLabel}
          </span>
        </div>
      </div>
      <div className="mt-3">
        <h3 className="text-base font-semibold text-gray-900">{group.name}</h3>
        {group.teacher && (
          <p className="mt-2 text-xs text-gray-500">담임 · {group.teacher}</p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3">
        <span className="text-xs font-medium text-gray-500">출석 열기</span>
        <svg
          className="h-4 w-4 text-gray-400 transition-transform group-hover:translate-x-0.5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
        </svg>
      </div>
    </Link>
  );
}
