"use client";

import Link from "next/link";

/**
 * 리포트·헌금 화면의 연도 선택 칩 (예: 2026 · 2027).
 * 누르면 basePath?year=YYYY 로 이동해 그 연도 기준 데이터를 다시 불러와요.
 */
export function YearSwitcher({
  years,
  selectedYear,
  basePath,
  preserve,
  compact = false,
  ariaLabel = "연도 선택",
}: {
  years: number[];
  selectedYear: number;
  currentYear?: number;
  basePath: string;
  /** 연도를 바꿔도 유지할 쿼리 (예: ?week=2026-12-27) */
  preserve?: Record<string, string | undefined>;
  compact?: boolean;
  ariaLabel?: string;
}) {
  function hrefFor(year: number): string {
    const params = new URLSearchParams();
    if (preserve) {
      for (const [key, value] of Object.entries(preserve)) {
        if (value) params.set(key, value);
      }
    }
    params.set("year", String(year));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
      {!compact && (
        <span className="px-1 text-[13px] font-semibold text-gray-500">연도</span>
      )}
      {years.map((year) => {
        const active = year === selectedYear;
        return (
          <Link
            key={year}
            href={hrefFor(year)}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`rounded-full font-semibold ring-1 transition-colors ${
              compact ? "px-2.5 py-1 text-[13px]" : "px-3.5 py-1.5 text-[14px]"
            } ${
              active
                ? "bg-honey-100 text-honey-700 ring-honey-300"
                : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50 hover:text-gray-900"
            }`}
          >
            {year}
          </Link>
        );
      })}
    </nav>
  );
}
