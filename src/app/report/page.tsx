import { Suspense } from "react";
import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { ReportSkeletonContent, SkeletonMain } from "@/components/LoadingSkeleton";
import { SetupBanner } from "@/components/SetupBanner";
import { ReportView } from "@/components/report/ReportView";
import { getKstToday, getKstYear, parseYearParam } from "@/lib/dates";
import { fetchRecordedYears, fetchReportData } from "@/lib/data";
import { buildYearOptions, type ReportData } from "@/lib/report";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "리포트",
};

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const configured = isSupabaseConfigured();
  const { year: yearParam } = await searchParams;
  const currentYear = getKstYear();
  // ?year=YYYY (없거나 이상하면 KST 현재 연도)
  const year = parseYearParam(yearParam, currentYear);
  // 12월에는 내년 미리보기 칩도 보여줘요 (2026-12-28 → 2026 · 2027)
  const includeNextYear = getKstToday().slice(5, 7) === "12";

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader title="리포트" subtitle="학년별 · 학생별 · 헌금" />
      {!configured && <SetupBanner />}
      {/* 연도 칩을 바꾸면 먼저 스켈레톤을 보여 주고 새 연도 데이터를 스트리밍해요. */}
      <Suspense
        key={year}
        fallback={
          <SkeletonMain>
            <ReportSkeletonContent />
          </SkeletonMain>
        }
      >
        <ReportYearView
          year={year}
          currentYear={currentYear}
          includeNextYear={includeNextYear}
          configured={configured}
        />
      </Suspense>
    </div>
  );
}

async function ReportYearView({
  year,
  currentYear,
  includeNextYear,
  configured,
}: {
  year: number;
  currentYear: number;
  includeNextYear: boolean;
  configured: boolean;
}) {
  let data: ReportData | null = null;
  let recordedYears: number[] = [];
  let error: string | null = null;

  if (configured) {
    try {
      [data, recordedYears] = await Promise.all([
        fetchReportData(year),
        fetchRecordedYears(),
      ]);
    } catch (e) {
      error =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e !== null && "message" in e
            ? String((e as { message: unknown }).message)
            : "Failed to load report";
    }
  }

  const years = buildYearOptions(recordedYears, currentYear, year, includeNextYear);

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
      {error && (
        <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-[14px] text-rose-700">
          리포트를 불러오지 못했어요 ({error}). 잠시 뒤 새로고침해 주세요.
        </div>
      )}
      {data && <ReportView data={data} years={years} />}
    </main>
  );
}
