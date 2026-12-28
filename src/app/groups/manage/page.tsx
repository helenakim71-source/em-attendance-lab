import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { ManageGroupsForm } from "@/components/ManageGroupsForm";
import { SetupBanner } from "@/components/SetupBanner";
import { fetchGroups } from "@/lib/data";
import { getKstToday, getKstYear } from "@/lib/dates";
import { BASE_GRADE_YEAR } from "@/lib/grades";
import {
  computeGraduationMovePreview,
  computeMarketSettlementPreview,
  type GraduationMovePreview,
  type MarketSettlementPreview,
} from "@/lib/manage-ops";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "반 관리",
};

export default async function ManageGroupsPage() {
  const configured = isSupabaseConfigured();
  const year = getKstYear();
  const today = getKstToday();
  const groups = configured ? await fetchGroups() : [];

  // 관리 화면 미리보기(읽기 전용): 졸업반(H) 이동 대상 · 달란트 플리마켓 정산 대상
  let graduationPreview: GraduationMovePreview = {
    baseYear: BASE_GRADE_YEAR,
    candidates: [],
  };
  let settlementPreview: MarketSettlementPreview = {
    year,
    logDate: today,
    reason: `${today} 플리마켓 전액 사용(정산)`,
    targets: [],
    totalTalent: 0,
  };
  if (configured) {
    try {
      [graduationPreview, settlementPreview] = await Promise.all([
        computeGraduationMovePreview(),
        computeMarketSettlementPreview(year),
      ]);
    } catch (e) {
      console.error("Failed to load manage previews", e);
    }
  }

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader title="반 관리" backHref="/" />
      {!configured && <SetupBanner />}
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <ManageGroupsForm
          groups={groups}
          graduationPreview={graduationPreview}
          settlementPreview={settlementPreview}
        />
      </main>
    </div>
  );
}
