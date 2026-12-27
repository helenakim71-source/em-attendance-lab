import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";
import { ReportView } from "@/components/report/ReportView";
import { getKstYear } from "@/lib/dates";
import { fetchReportData } from "@/lib/data";
import type { ReportData } from "@/lib/report";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const configured = isSupabaseConfigured();
  const year = getKstYear();

  let data: ReportData | null = null;
  let error: string | null = null;

  if (configured) {
    try {
      data = await fetchReportData(year);
    } catch (e) {
      error =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e !== null && "message" in e
            ? String((e as { message: unknown }).message)
            : "Failed to load report";
    }
  }

  return (
    <div className="flex min-h-full flex-col bg-stone-50">
      <AppHeader title="Report" subtitle="학년별 · 담임별 · 출석률 · 헌금 집계" />
      {!configured && <SetupBanner />}

      {error && (
        <div className="mx-4 mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          리포트를 불러오지 못했어요 ({error}). 잠시 뒤 새로고침해 주세요.
        </div>
      )}

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        {data && <ReportView data={data} />}
      </main>
      <BottomNav />
    </div>
  );
}
