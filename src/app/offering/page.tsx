import { Suspense } from "react";
import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { OfferingSkeletonContent, SkeletonMain } from "@/components/LoadingSkeleton";
import { OfferingTable } from "@/components/OfferingTable";
import { SetupBanner } from "@/components/SetupBanner";
import { WeekSelector } from "@/components/WeekSelector";
import { getSundayDate, parseWeekParam } from "@/lib/dates";
import {
  fetchAttendanceSummaryDetailForWeek,
  fetchMonthlyStats,
  fetchOfferingForWeek,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "헌금",
};

export default async function OfferingPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const weekDate = parseWeekParam(week, getSundayDate());

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-full flex-col bg-[#FDFCF9]">
        <AppHeader title="헌금" subtitle="주일 헌금 · 최근 12개월" />
        <SetupBanner />
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader title="헌금" subtitle="주일 헌금 · 최근 12개월" />
      {/* 주일을 바꾸면(< >) 먼저 스켈레톤을 보여 주고 새 주일 데이터를 스트리밍해요. */}
      <Suspense
        key={weekDate}
        fallback={
          <SkeletonMain>
            <OfferingSkeletonContent />
          </SkeletonMain>
        }
      >
        <OfferingWeekView weekDate={weekDate} />
      </Suspense>
    </div>
  );
}

async function OfferingWeekView({ weekDate }: { weekDate: string }) {
  const [offering, summaryDetail, monthlyStats] = await Promise.all([
    fetchOfferingForWeek(weekDate),
    fetchAttendanceSummaryDetailForWeek(weekDate),
    fetchMonthlyStats(),
  ]);

  return (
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
        summaryDetail={summaryDetail}
        monthlyStats={monthlyStats}
      />
    </main>
  );
}
