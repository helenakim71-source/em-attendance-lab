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
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-[14px] font-semibold text-gray-800 shadow-sm transition-all hover:border-gray-400 hover:bg-gray-50 active:scale-[0.98]"
          >
            <svg
              className="h-4 w-4 text-honey-600"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.8}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.343 3.94c.09-.542.56-.94 1.11-.94h1.093c.55 0 1.02.398 1.11.94l.149.894c.07.424.384.764.78.93.398.164.855.142 1.205-.108l.737-.527a1.125 1.125 0 0 1 1.45.12l.773.774c.39.389.44 1.002.12 1.45l-.527.737c-.25.35-.272.806-.107 1.204.165.397.505.71.93.78l.893.15c.543.09.94.559.94 1.109v1.094c0 .55-.397 1.02-.94 1.11l-.894.149c-.424.07-.764.383-.929.78-.165.398-.143.854.107 1.204l.527.738c.32.447.269 1.06-.12 1.45l-.774.773a1.125 1.125 0 0 1-1.449.12l-.738-.527c-.35-.25-.806-.272-1.203-.107-.398.165-.71.505-.781.929l-.149.894c-.09.542-.56.94-1.11.94h-1.094c-.55 0-1.019-.398-1.11-.94l-.148-.894c-.071-.424-.384-.764-.781-.93-.398-.164-.854-.142-1.204.108l-.738.527c-.447.32-1.06.269-1.45-.12l-.773-.774a1.125 1.125 0 0 1-.12-1.45l.527-.737c.25-.35.273-.806.108-1.204-.165-.397-.505-.71-.93-.78l-.894-.15c-.542-.09-.94-.56-.94-1.109v-1.094c0-.55.398-1.02.94-1.11l.894-.149c.424-.07.765-.383.93-.78.165-.398.143-.854-.107-1.204l-.527-.738a1.125 1.125 0 0 1 .12-1.45l.773-.773a1.125 1.125 0 0 1 1.45-.12l.737.527c.35.25.807.272 1.204.107.397-.165.71-.505.78-.929l.15-.894Z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
            </svg>
            반 관리
            <svg
              className="h-3.5 w-3.5 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.2}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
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
