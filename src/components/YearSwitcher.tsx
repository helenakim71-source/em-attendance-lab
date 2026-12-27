"use client";

import Link, { useLinkStatus } from "next/link";
import { Spinner } from "@/components/Spinner";

/** 연도 칩을 누르고 새 연도 데이터를 불러오는 동안만 보이는 작은 스피너 */
function LinkPendingSpinner() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <Spinner className="ml-1 inline-block h-3 w-3" />;
}

/**
 * 리포트 화면의 연도 선택 칩 (예: 2026 · 2027).
 * 누르면 basePath?year=YYYY 로 이동해 그 연도 기준 데이터를 다시 불러와요.
 */
export function YearSwitcher({
  years,
  selectedYear,
  basePath,
  ariaLabel = "연도 선택",
}: {
  years: number[];
  selectedYear: number;
  basePath: string;
  ariaLabel?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
      <span className="px-1 text-[13px] font-semibold text-gray-500">연도</span>
      {years.map((year) => {
        const active = year === selectedYear;
        return (
          <Link
            key={year}
            href={`${basePath}?year=${year}`}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-[14px] font-semibold ring-1 transition-colors active:scale-[0.97] ${
              active
                ? "bg-honey-100 text-honey-700 ring-honey-300"
                : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50 hover:text-gray-900"
            }`}
          >
            {year}
            <LinkPendingSpinner />
          </Link>
        );
      })}
    </nav>
  );
}
