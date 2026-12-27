import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { NoticeTimeline } from "@/components/NoticeTimeline";
import { SetupBanner } from "@/components/SetupBanner";
import { SundayDutyBoard } from "@/components/SundayDutyBoard";
import { addDays, getSundayDate } from "@/lib/dates";
import { fetchNotices, fetchSundayDuties } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "공지",
};

export default async function NoticePage() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <div className="flex min-h-full flex-col bg-[#FDFCF9]">
        <AppHeader title="공지" subtitle="주일 담당 · 공지·행사" />
        <SetupBanner />
      </div>
    );
  }

  const thisSunday = getSundayDate();
  const prevSunday = addDays(thisSunday, -7);
  const nextSunday = addDays(thisSunday, 7);

  const [notices, dutyResult] = await Promise.all([
    fetchNotices(),
    fetchSundayDuties([prevSunday, thisSunday, nextSunday]),
  ]);

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader title="공지" subtitle="주일 담당 · 공지·행사" />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <SundayDutyBoard
          thisSunday={thisSunday}
          nextSunday={nextSunday}
          initialDuties={dutyResult.duties}
          available={dutyResult.available}
        />
        <NoticeTimeline notices={notices} />
      </main>
    </div>
  );
}
