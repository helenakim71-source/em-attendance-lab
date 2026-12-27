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
      className={`group block rounded-2xl border p-4 transition-[filter] hover:brightness-[0.985] active:brightness-[0.96] ${group.borderColor} ${group.bgColor}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-white/70 text-[18px] font-bold ${group.borderColor} ${group.color}`}
        >
          {group.badgeLabel}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {/* 완료/대기 칩 — 출석 완료는 소프트 민트, 대기는 연회색 */}
          {isCompleted ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              완료
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-[13px] font-medium text-gray-500 ring-1 ring-white/80">
              <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
              대기
            </span>
          )}
          <span className="whitespace-nowrap rounded-full bg-white/70 px-2.5 py-1 text-[13px] font-semibold text-gray-600 ring-1 ring-white/80">
            {countLabel}
          </span>
        </div>
      </div>
      <div className="mt-3">
        <h3 className={`text-[17px] font-bold leading-snug ${group.color}`}>
          {group.name}
        </h3>
        {group.teacher && (
          <p className="mt-1.5 text-[14px] font-medium text-gray-600">
            담임 · {group.teacher}
          </p>
        )}
      </div>
      <div className={`mt-3 flex items-center justify-between border-t pt-3 ${group.borderColor}`}>
        <span className={`text-[14px] font-semibold ${group.color}`}>출석 열기</span>
        <svg
          className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 ${group.color}`}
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
