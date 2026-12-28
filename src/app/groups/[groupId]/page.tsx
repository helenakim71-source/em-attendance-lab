import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AttendanceSheet } from "@/components/AttendanceSheet";
import { GroupSkeletonContent, SkeletonPage } from "@/components/LoadingSkeleton";
import { SetupBanner } from "@/components/SetupBanner";
import { WeekSelector } from "@/components/WeekSelector";
import { getKstToday, getKstYear, getSundayDate, parseWeekParam } from "@/lib/dates";
import {
  fetchAttendanceForWeek,
  fetchAttendanceSummaryDetailForWeek,
  fetchGroupById,
  fetchGroupRosterForWeek,
  fetchStudentsByGroup,
  fetchGroupIds,
  fetchGroupYearAttendance,
  fetchTalentLogs,
  fetchTalentGroupStudents,
} from "@/lib/data";
import { usesYearEndRoster } from "@/lib/report";
import { getTeacherForYear } from "@/lib/teachersByYear";
import { emptyAttendanceSummary } from "@/lib/attendance-summary";
import type { BulkTalentGroup } from "@/components/BulkTalentModal";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { AttendanceStatus, TalentLog } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ groupId: string }>;
}): Promise<Metadata> {
  const { groupId } = await params;
  const id = groupId.toUpperCase();
  return { title: id === "TEACHER" ? "교사 출석" : `${id}반 출석` };
}

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { groupId } = await params;
  const { week } = await searchParams;
  const weekDate = parseWeekParam(week, getSundayDate());

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex min-h-full flex-col bg-[#FDFCF9]">
        <AppHeader title={`Group ${groupId.toUpperCase()} 출석`} backHref="/" />
        <SetupBanner />
      </div>
    );
  }

  // 주일을 바꾸면(< >) 먼저 스켈레톤을 보여 주고 새 주일 데이터를 스트리밍해요.
  return (
    <Suspense
      key={`${groupId}:${weekDate}`}
      fallback={
        <SkeletonPage>
          <GroupSkeletonContent />
        </SkeletonPage>
      }
    >
      <GroupWeekView groupId={groupId} weekDate={weekDate} />
    </Suspense>
  );
}

async function GroupWeekView({
  groupId,
  weekDate,
}: {
  groupId: string;
  weekDate: string;
}) {
  // 연간 출석 통계·달란트의 기준 연도. 보고 있는 주일(week_date)의 연도로 맞춰요.
  // 기본 주일은 가장 최근 주일이라 평소엔 KST 현재 연도이고, 1/1~1/2처럼 주일이 작년 12월이면
  // 그 주일의 해(2026)로 맞춰 attendance_records와 talent_logs가 항상 같은 연도끼리 매칭되게 해요.
  const year = Number(weekDate.slice(0, 4)) || getKstYear();
  const today = getKstToday();
  // 과거 연도(기준 연도 2026 이하 또는 올해 이전) 주일은 그 주의 attendance_records.group_id 기준 반 편성으로 복원해요.
  // (예: 2026-12-27 B반 = 그날 B반이었던 9명, H반 = 허서연·김라희 2명)
  const snapshotRoster = usesYearEndRoster(year, getKstYear());

  // 1단계: 서로 독립적인 조회(반 정보·반 학생·반 목록·주일 출석 요약·달란트 일괄 모달용 학생)를 한 번에 병렬 실행해요.
  // 주일 요약·달란트 일괄 모달용 조회는 실패해도 화면이 죽지 않게 빈 값으로 대체해요(기존 try/catch 폴백 유지).
  const summaryAndTalentGroups = Promise.all([
    fetchAttendanceSummaryDetailForWeek(weekDate),
    fetchTalentGroupStudents(),
  ])
    .then(([detail, groupsStudents]) => ({ detail, groupsStudents }))
    .catch((e) => {
      console.error("Failed to load weekly summary / bulk talent data", e);
      return {
        detail: emptyAttendanceSummary(weekDate),
        groupsStudents: [] as BulkTalentGroup[],
      };
    });

  const [group, students, allGroups, { detail: summaryDetail, groupsStudents: talentGroupStudents }] =
    await Promise.all([
      fetchGroupById(groupId),
      snapshotRoster
        ? fetchGroupRosterForWeek(groupId, weekDate)
        : fetchStudentsByGroup(groupId),
      fetchGroupIds(),
      summaryAndTalentGroups,
    ]);
  if (!group) notFound();
  // 담임 이름도 보고 있는 연도(year) 기준 — 2026 B반은 조영은 선생님
  const teacherForYear = getTeacherForYear(year, groupId, group.teacher);

  const studentIds = students.map((s) => s.id);
  const talentGroupIds = talentGroupStudents.flatMap((g) => g.students.map((s) => s.id));
  // 연간 출석 통계·달란트는 TEACHER 반을 뺀 학생이 있을 때만 조회해요 (기존 조건 유지)
  const includeCurrentTalent = groupId !== "TEACHER" && students.length > 0;
  // 현재 반 학생 + 달란트 일괄 모달 대상(A~E 정규반) 학생 ID를 합집합으로 묶어 달란트 기록을 딱 1번만 조회해요.
  const talentIds = Array.from(
    new Set([...(includeCurrentTalent ? studentIds : []), ...talentGroupIds])
  );

  // 2단계: 남은 조회(이번 주 출석 · 연간 출석 통계 · 달란트 기록)도 한 번에 병렬 실행해요.
  // DB 마이그레이션 전이거나 조회가 실패해도 출석 체크 화면은 그대로 동작하게 비어 있는 값으로 대체
  const yearlyAttendancePromise = includeCurrentTalent
    ? fetchGroupYearAttendance(year, studentIds).catch((e) => {
        console.error("Failed to load yearly attendance stats", e);
        return null;
      })
    : Promise.resolve(null);
  const talentPromise =
    talentIds.length > 0
      ? fetchTalentLogs(talentIds)
      : Promise.resolve({ logs: [] as TalentLog[], available: true });

  const [records, attendanceYear, talent] = await Promise.all([
    fetchAttendanceForWeek(weekDate, studentIds),
    yearlyAttendancePromise,
    talentPromise,
  ]);

  const initialRecords = Object.fromEntries(
    records.map((r) => [r.studentId, r.status])
  ) as Record<string, AttendanceStatus>;

  // 출석률(첫 방문일 이후 주수 기준) 계산용 원본 기록 + 달란트 기록
  let weeks: string[] = [];
  let statusByStudent: Record<string, Record<string, AttendanceStatus>> = {};
  let talentLogs: TalentLog[] = [];
  let talentAvailable = true;

  if (attendanceYear) {
    const studentIdSet = new Set(studentIds);
    weeks = attendanceYear.weeks;
    statusByStudent = attendanceYear.statusByStudent;
    // 합쳐서 1번만 가져온 달란트 기록에서 이 반 학생 것만 추출 (연도 구분 없이 전부 — 화면에서 year 기준으로 합산·분리)
    talentLogs = talent.logs.filter((l) => studentIdSet.has(l.studentId));
    talentAvailable = talent.available;
  }

  // 달란트 일괄 적립 모달용 (A~E 정규반 학생 + 기존 달란트 기록) — G/N 방문·신규 반은 달란트 제외
  let allTalentLogs: TalentLog[] = [];
  if (talentGroupIds.length > 0) {
    const talentGroupIdSet = new Set(talentGroupIds);
    allTalentLogs = talent.logs.filter((l) => talentGroupIdSet.has(l.studentId));
  }

  return (
    <div className="flex min-h-full flex-col bg-[#FDFCF9]">
      <AppHeader
        title={`${group.name} 출석`}
        subtitle={teacherForYear ? `담임 · ${teacherForYear}` : undefined}
        backHref="/"
      />

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <div className="mb-4">
          <Suspense
            fallback={
              <div className="h-14 animate-pulse rounded-xl bg-gray-100" />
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
          historicalRoster={snapshotRoster}
          initialRecords={initialRecords}
          allGroups={allGroups}
          year={year}
          weeks={weeks}
          statusByStudent={statusByStudent}
          initialTalentLogs={talentLogs}
          talentAvailable={talentAvailable}
          today={today}
          summaryDetail={summaryDetail}
          talentGroupStudents={talentGroupStudents}
          allTalentLogs={allTalentLogs}
        />
      </main>
    </div>
  );
}
