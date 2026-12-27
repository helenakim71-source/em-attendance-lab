import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { ManageGroupsForm } from "@/components/ManageGroupsForm";
import { SetupBanner } from "@/components/SetupBanner";
import { fetchGroups } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "반 관리",
};

export default async function ManageGroupsPage() {
  const configured = isSupabaseConfigured();
  const groups = configured ? await fetchGroups() : [];

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader title="반 관리" backHref="/" />
      {!configured && <SetupBanner />}
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <ManageGroupsForm groups={groups} />
      </main>
    </div>
  );
}
