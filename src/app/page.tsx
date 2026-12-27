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
  const regularGroupCount = groups.filter((g) => g.id !== "TEACHER").length;

  const summaryStudentTotal = summaryDetail.regularPresent + summaryDetail.visitorPresent;
  const summaryText = formatAttendanceSummaryText(summaryDetail);

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader
        title="출석"
        subtitle={
          groups.length > 0
            ? `${regularGroupCount}개 반 · ${totalStudents}명 · 교사 ${totalTeachers}명`
            : "EM Children Ministry"
        }
      />

      {!configured && <SetupBanner />}

      {error && (
        <div className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-[14px] text-rose-700">
          데이터를 불러오지 못했어요 ({error}). 잠시 뒤 새로고침해 주세요.
        </div>
      )}

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <section className="mb-3 rounded-2xl border border-butter-200 bg-butter-100 p-5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-honey-500" />
            <p className="text-[13px] font-semibold text-ink-soft">
              {formatWeekLabel(weekDate)}
            </p>
          </div>
          <h2 className="mt-1.5 text-[22px] font-bold text-gray-900">EM Children</h2>
          <p className="mt-1.5 text-[15px] text-ink-soft">
            출석할 반을 선택하세요.
          </p>
        </section>

        {/* 이번 주일 출석 요약 — 1탭 복사 (참관/OB/게스트 칸 제외, 학생/교사 수만) */}
        <section className="mb-3 rounded-2xl border border-butter-200 bg-butter-100 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-ink-soft">
                {formatMonthDay(weekDate)} 주일 출석 요약
              </p>
              <p className="mt-1 text-[22px] font-bold text-gray-900">
                학생 {summaryStudentTotal}
                <span className="mx-1.5 text-butter-300">·</span>
                교사 {summaryDetail.teacherPresent}
              </p>
              <p className="mt-1 break-keep text-[13px] leading-relaxed text-ink-soft">
                {summaryDetail.hasRecords
                  ? `기등록 ${summaryDetail.regularPresent} · 방문 ${summaryDetail.visitorPresent}`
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
          <h2 className="text-[16px] font-bold text-gray-900">반 목록</h2>
          <Link
            href="/groups/manage"
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-honey-700 transition-colors hover:bg-honey-100"
          >
            반 관리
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
          <p className="text-center text-[14px] text-gray-500">
            표시할 반이 없어요. Supabase에 반(A~E)을 먼저 등록해 주세요.
          </p>
        ) : null}
      </main>

      <BottomNav />
    </div>
  );
}
