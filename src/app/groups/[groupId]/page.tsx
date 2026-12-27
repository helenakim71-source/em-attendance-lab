import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AttendanceSheet } from "@/components/AttendanceSheet";
import { BottomNav } from "@/components/BottomNav";
import { SetupBanner } from "@/components/SetupBanner";
import { WeekSelector } from "@/components/WeekSelector";
import { getKstToday, getKstYear, getSundayDate } from "@/lib/dates";
import {
  fetchAttendanceForWeek,
  fetchGroupById,
  fetchStudentsByGroup,
  fetchGroupIds,
  fetchGroupYearAttendance,
  fetchTalentLogs,
} from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { AttendanceStatus, TalentLog } from "@/lib/types";

export const dynamic = "force-dynamic";
export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { groupId } = await params;
  const { week } = await searchParams;
  const weekDate = week ?? getSundayDate();
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <div className="flex min-h-full flex-col bg-stone-50">
        <AppHeader title={`Group ${groupId.toUpperCase()}`} backHref="/" />
        <SetupBanner />
        <BottomNav />
      </div>
    );
  }

  const year = getKstYear();
  const today = getKstToday();

  const [group, students, allGroups] = await Promise.all([
    fetchGroupById(groupId),
    fetchStudentsByGroup(groupId),
    fetchGroupIds(),
  ]);
  if (!group) notFound();
  const records = await fetchAttendanceForWeek(
    weekDate,
    students.map((s) => s.id)
  );

  const initialRecords = Object.fromEntries(
    records.map((r) => [r.studentId, r.status])
  ) as Record<string, AttendanceStatus>;

  // 출석률(첫 방문일 이후 주수 기준) 계산용 원본 기록 + 달란트 기록
  // DB 마이그레이션 전이거나 조회가 실패해도 출석 체크 화면은 그대로 동작하게 비어 있는 값으로 대체
  let weeks: string[] = [];
  let statusByStudent: Record<string, Record<string, AttendanceStatus>> = {};
  let talentLogs: TalentLog[] = [];
  let talentAvailable = true;

  if (groupId !== "TEACHER" && students.length > 0) {
    try {
      const [attendanceYear, talent] = await Promise.all([
        fetchGroupYearAttendance(
          year,
          students.map((s) => s.id)
        ),
        fetchTalentLogs(students.map((s) => s.id)),
      ]);
      weeks = attendanceYear.weeks;
      statusByStudent = attendanceYear.statusByStudent;
      talentLogs = talent.logs;
      talentAvailable = talent.available;
    } catch (e) {
      console.error("Failed to load yearly attendance stats", e);
    }
  }

  return (
    <div className="flex min-h-full flex-col bg-stone-50">
      <AppHeader
        title={`Group ${group.id} Attendance`}
        subtitle={group.teacher ?? undefined}
        backHref="/"
      />

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <div className="mb-4">
          <Suspense
            fallback={
              <div className="h-14 animate-pulse rounded-xl bg-stone-200" />
            }
          >
            <WeekSelector weekDate={weekDate} />
          </Suspense>
        </div>

        <AttendanceSheet
          key={weekDate}
          groupId={groupId}
          weekDate={weekDate}
          students={students}
          initialRecords={initialRecords}
          allGroups={allGroups}
          year={year}
          weeks={weeks}
          statusByStudent={statusByStudent}
          initialTalentLogs={talentLogs}
          talentAvailable={talentAvailable}
          today={today}
        />
      </main>

      <BottomNav />
    </div>
  );
}
