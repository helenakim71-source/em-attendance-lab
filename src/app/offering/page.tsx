import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { OfferingTable } from "@/components/OfferingTable";
import { SetupBanner } from "@/components/SetupBanner";
import { WeekSelector } from "@/components/WeekSelector";
import { getKstToday, getKstYear, getSundayDate, parseWeekParam, parseYearParam } from "@/lib/dates";
import {
  fetchAttendanceSummaryDetailForWeek,
  fetchAttendanceSummaryForWeek,
  fetchMonthlyStats,
  fetchOfferingForWeek,
  fetchRecordedYears,
  fetchYearlyAttendanceStats,
} from "@/lib/data";
import { buildYearOptions } from "@/lib/report";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default async function OfferingPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; year?: string }>;
}) {
  const { week, year: yearParam } = await searchParams;
  const weekDate = parseWeekParam(week, getSundayDate());
  const configured = isSupabaseConfigured();
  // KST 기준 현재 연도 (UTC 서버에서 1/1 00시 KST에 연도가 밀리지 않게)
  const currentYear = getKstYear();
  // 하단 Attendance Stats 연도 — ?year=YYYY (없거나 이상하면 보고 있는 주일의 연도, 예: 2027-01-03 → 2027)
  const weekYear = Number(weekDate.slice(0, 4)) || currentYear;
  const selectedYear = parseYearParam(yearParam, weekYear);
  const includeNextYear = getKstToday().slice(5, 7) === "12";

  if (!configured) {
    return (
      <div className="flex min-h-full flex-col bg-[#FDFCF9]">
        <AppHeader title="헌금" subtitle="주일 헌금 · 출석 통계" />
        <SetupBanner />
        <BottomNav />
      </div>
    );
  }

  const [offering, summary, summaryDetail, monthlyStats, yearlyStats, recordedYears] = await Promise.all([
    fetchOfferingForWeek(weekDate),
    fetchAttendanceSummaryForWeek(weekDate),
    fetchAttendanceSummaryDetailForWeek(weekDate),
    fetchMonthlyStats(),
    fetchYearlyAttendanceStats(selectedYear),
    fetchRecordedYears(),
  ]);
  const years = buildYearOptions(recordedYears, currentYear, selectedYear, includeNextYear);

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader title="헌금" subtitle="주일 헌금 · 출석 통계" />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <div className="mb-4">
          <Suspense
            fallback={<div className="h-14 animate-pulse rounded-xl bg-gray-100" />}
          >
            <WeekSelector weekDate={weekDate} />
          </Suspense>
        </div>
        <OfferingTable
          key={weekDate}
          weekDate={weekDate}
          initialAmount={offering?.amount ?? 0}
          summary={summary}
          summaryDetail={summaryDetail}
          monthlyStats={monthlyStats}
          yearlyStats={yearlyStats}
          selectedYear={selectedYear}
          years={years}
          weekParam={week}
        />
      </main>
      <BottomNav />
    </div>
  );
}
