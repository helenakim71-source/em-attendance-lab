import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { CopyButton } from "@/components/CopyButton";
import { GroupCard } from "@/components/GroupCard";
import { NewFriendBadges } from "@/components/NewFriendBadges";
import { SetupBanner } from "@/components/SetupBanner";
import { formatMonthDay, formatWeekLabel, getSundayDate } from "@/lib/dates";
import {
  fetchGroups,
  fetchAttendanceCompletedGroups,
  fetchAttendanceSummaryDetailForWeek,
  fetchNewFriendChecklist,
} from "@/lib/data";
import {
  emptyAttendanceSummary,
  formatAttendanceSummaryText,
  type WeeklyAttendanceSummaryDetail,
} from "@/lib/attendance-summary";
import type { NewFriendSummary } from "@/lib/report";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { Group } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  let groups: Group[] = [];
  let completedGroups = new Set<string>();
  let error: string | null = null;
  const weekDate = getSundayDate();

  let summaryDetail: WeeklyAttendanceSummaryDetail = emptyAttendanceSummary(weekDate);
  let newFriends: NewFriendSummary = { total: 0, missingContact: [], notInvited: [] };

  if (configured) {
    try {
      [groups, completedGroups] = await Promise.all([
        fetchGroups(),
        fetchAttendanceCompletedGroups(weekDate),
      ]);
    } catch (e) {
      error =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e !== null && "message" in e
            ? String((e as { message: unknown }).message)
            : "Failed to load groups";
    }
    try {
      [summaryDetail, newFriends] = await Promise.all([
        fetchAttendanceSummaryDetailForWeek(weekDate),
        fetchNewFriendChecklist(),
      ]);
    } catch (e) {
      console.error("Failed to load weekly summary / new friend checklist", e);
    }
  }

  const totalStudents = groups
  .filter((g) => g.id !== "TEACHER")
  .reduce((sum, g) => sum + g.studentCount, 0);
  const totalTeachers = groups.find((g) => g.id === "TEACHER")?.studentCount ?? 0;

  const summaryStudentTotal = summaryDetail.regularPresent + summaryDetail.visitorPresent;
  const summaryBreakdown = summaryDetail.byGroup.map((g) => `${g.groupId}${g.present}`).join("·");
  const summaryText = formatAttendanceSummaryText(summaryDetail);

  return (
    <div className="flex min-h-full flex-col bg-stone-50">
      <AppHeader
        title="Attendance"
        subtitle={
          groups.length > 0
            ? `${groups.filter(g => g.id !== "TEACHER").length} groups · ${totalStudents} students · ${totalTeachers} teachers`
            : "EM Children Ministry"
        }
      />

      {!configured && <SetupBanner />}

      {error && (
        <div className="mx-4 mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Couldn&apos;t load the data right now ({error}). Please refresh the page in a moment.
        </div>
      )}

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <section className="mb-4 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-5 text-white shadow-lg shadow-amber-200/40">
          <p className="text-sm font-medium text-amber-100">
            {formatWeekLabel(weekDate)}
          </p>
          <h2 className="mt-1 text-xl font-bold">EM Children Ministry</h2>
          <p className="mt-2 text-sm text-amber-100/90">
            Select a group to take attendance
          </p>
        </section>

        {/* 이번 주일 출석 요약 — 1탭 복사 (참관/OB/게스트 칸 제외, 학생/교사 수만) */}
        <section className="mb-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/60">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-500">
                {formatMonthDay(weekDate)} 주일 출석 요약
              </p>
              <p className="mt-1 text-lg font-bold text-stone-800">
                학생 {summaryStudentTotal}
                <span className="mx-1.5 text-stone-300">·</span>
                교사 {summaryDetail.teacherPresent}
              </p>
              <p className="mt-0.5 break-keep text-[11px] leading-relaxed text-stone-500">
                {summaryDetail.hasRecords
                  ? `기등록 ${summaryDetail.regularPresent} · 방문 ${summaryDetail.visitorPresent} | ${summaryBreakdown}`
                  : "이 주일 출석 기록이 아직 없어요."}
              </p>
            </div>
            <CopyButton
              text={summaryText}
              label="출석 요약 복사"
              disabled={!summaryDetail.hasRecords}
              className="shrink-0"
            />
          </div>
        </section>

        {/* 새친구 체크리스트 배지 — 누르면 해당 목록 */}
        {configured && (
          <div className="mb-4">
            <NewFriendBadges summary={newFriends} />
          </div>
        )}

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-stone-700">Groups</h2>
          <Link
            href="/groups/manage"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            Manage Groups
          </Link>
        </div>

        {groups.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                isCompleted={completedGroups.has(group.id)}
              />
            ))}
          </div>
        ) : configured && !error ? (
          <p className="text-center text-sm text-stone-500">
            No groups found. Run the schema SQL to seed groups A–E.
          </p>
        ) : null}
      </main>

      <BottomNav />
    </div>
  );
}
