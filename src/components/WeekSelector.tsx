"use client";

import { useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { formatWeekLabel, shiftWeek } from "@/lib/dates";
import { Spinner } from "@/components/Spinner";

export function WeekSelector({ weekDate }: { weekDate: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function navigate(weeks: number) {
    if (isPending) return;
    const next = shiftWeek(weekDate, weeks);
    const params = new URLSearchParams(searchParams.toString());
    params.set("week", next);
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  const arrowClass =
    "flex h-11 w-11 items-center justify-center rounded-xl text-gray-600 transition-all hover:bg-honey-100 hover:text-honey-700 active:scale-[0.94] disabled:opacity-40";

  return (
    <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white px-2 py-2">
      <button
        type="button"
        onClick={() => navigate(-1)}
        disabled={isPending}
        className={arrowClass}
        aria-label="이전 주일"
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>
      <div className="text-center" aria-live="polite">
        <p className="text-[16px] font-bold text-gray-900">
          {formatWeekLabel(weekDate)}
        </p>
        <p className="mt-0.5 flex items-center justify-center gap-1 text-[13px] text-gray-500">
          {isPending ? (
            <>
              <Spinner className="h-3 w-3" /> 불러오는 중…
            </>
          ) : (
            "주일"
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => navigate(1)}
        disabled={isPending}
        className={arrowClass}
        aria-label="다음 주일"
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
        </svg>
      </button>
    </div>
  );
}
