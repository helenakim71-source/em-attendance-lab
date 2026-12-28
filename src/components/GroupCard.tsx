import Link from "next/link";
import type { Group } from "@/lib/types";

/**
 * 홈(출석 탭) 반 카드 — 390px 화면에서 2열 컴팩트 그리드로 한 화면에 들어오게 만든 카드.
 * 큰 글씨 · 버터·허니 파스텔 틴트는 그대로 유지하고 상하 패딩/여백만 줄였어요.
 */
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
      className={`group flex min-w-0 flex-col rounded-2xl border p-3 transition-[filter] hover:brightness-[0.985] active:scale-[0.99] active:brightness-[0.96] ${group.borderColor} ${group.bgColor}`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-white/70 text-[15px] font-bold ${group.borderColor} ${group.color}`}
        >
          {group.badgeLabel}
        </span>
        {/* 완료/대기 칩 — 출석 완료는 소프트 민트, 대기는 연회색 */}
        {isCompleted ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            완료
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-[12px] font-medium text-gray-500 ring-1 ring-white/80">
            <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
            대기
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-1">
        <h3 className={`min-w-0 truncate text-[16px] font-bold leading-snug ${group.color}`}>
          {group.name}
        </h3>
        <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold text-gray-600">
          {countLabel}
        </span>
      </div>
      <p className="mt-0.5 min-h-[16px] truncate text-[12px] font-medium text-gray-600">
        {group.teacher ? `담임 · ${group.teacher}` : ""}
      </p>
    </Link>
  );
}

/** G(방문)·N(신규)·H(Alumni)·TEACHER(교사) 짧은 이름 */
const AUX_GROUP_LABEL: Record<string, string> = {
  G: "방문",
  N: "신규",
  H: "Alumni",
  TEACHER: "교사",
};

/**
 * 홈 보조 반 타일 — G·N·H·TEACHER 를 4열 컴팩트 타일로 정리해 한 화면에 들어오게 한 카드.
 */
export function MiniGroupCard({
  group,
  isCompleted,
}: {
  group: Group;
  isCompleted: boolean;
}) {
  const countLabel =
    group.id === "TEACHER" ? `교사 ${group.studentCount}명` : `${group.studentCount}명`;
  return (
    <Link
      href={`/groups/${group.id}`}
      className={`group flex min-w-0 flex-col items-center rounded-2xl border px-1.5 py-2 text-center transition-[filter] hover:brightness-[0.985] active:scale-[0.98] active:brightness-[0.96] ${group.borderColor} ${group.bgColor}`}
    >
      <div className="flex items-center gap-1">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border bg-white/70 text-[12px] font-bold ${group.borderColor} ${group.color}`}
        >
          {group.badgeLabel}
        </span>
        <span
          className={`h-1.5 w-1.5 rounded-full ${isCompleted ? "bg-emerald-500" : "bg-gray-300"}`}
          aria-label={isCompleted ? "완료" : "대기"}
          title={isCompleted ? "완료" : "대기"}
        />
      </div>
      <p className={`mt-1 w-full truncate text-[13px] font-bold leading-tight ${group.color}`}>
        {AUX_GROUP_LABEL[group.id] ?? group.name}
      </p>
      <p className="mt-0.5 w-full truncate whitespace-nowrap text-[12px] font-semibold text-gray-600">
        {countLabel}
      </p>
    </Link>
  );
}
