"use client";

import type { MonthlyStat, GroupAttendanceStat } from "@/lib/data";
import { useState, useTransition } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { saveOffering } from "@/app/actions";
import { CopyButton } from "@/components/CopyButton";
import { YearSwitcher } from "@/components/YearSwitcher";
import { formatCurrency, getKstToday } from "@/lib/dates";
import { getVisitBadge, isExcludedFromAverage } from "@/lib/visitors";
import {
  formatAttendanceSummaryText,
  type WeeklyAttendanceSummaryDetail,
} from "@/lib/attendance-summary";

function AttendanceStatSection({
  yearlyStats,
  selectedYear,
  years,
  weekParam,
}: {
  yearlyStats: GroupAttendanceStat[];
  selectedYear: number;
  years: number[];
  weekParam?: string;
}) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [openStudents, setOpenStudents] = useState<Record<string, boolean>>({});
  const today = getKstToday();

  function toggleGroup(groupId: string) {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  }

  function toggleStudent(studentId: string) {
    setOpenStudents((prev) => ({ ...prev, [studentId]: !prev[studentId] }));
  }

  function getColor(pct: number | null) {
    if (pct === null) return "text-gray-500";
    if (pct >= 80) return "text-emerald-600";
    if (pct >= 50) return "text-gray-600";
    return "text-rose-500";
  }

  function getBar(pct: number | null) {
    if (pct === null) return "bg-gray-200";
    if (pct >= 80) return "bg-emerald-500";
    if (pct >= 50) return "bg-gray-500";
    return "bg-rose-400";
  }

  function formatShort(date: string) {
    return date.slice(5).replace("-", "/");
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white">
      <div className="border-b border-gray-100 px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[16px] font-bold text-gray-900">
            {selectedYear}년 출석 통계
          </p>
          <YearSwitcher
            compact
            years={years}
            selectedYear={selectedYear}
            basePath="/offering"
            preserve={weekParam ? { week: weekParam } : undefined}
            ariaLabel="출석 통계 연도 선택"
          />
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-gray-500">
          출석률 높은 순 · 첫 방문일 이후 주수 기준 · 단기·1회 방문은 그룹 평균에서 제외 · 그룹/이름을 눌러 펼치기
        </p>
      </div>

      <div className="divide-y divide-gray-100">
        {yearlyStats.map((group) => {
          const isOpen = openGroups[group.groupId] ?? false;
          const ratedStudents = group.students.filter(
            (s) => s.percentage !== null && !isExcludedFromAverage(s.visitType)
          );
          const groupAvg =
            ratedStudents.length > 0
              ? Math.round(
                  ratedStudents.reduce((sum, s) => sum + (s.percentage ?? 0), 0) /
                    ratedStudents.length
                )
              : null;

          return (
            <div key={group.groupId}>
              <button
                type="button"
                onClick={() => toggleGroup(group.groupId)}
                className="flex w-full items-center justify-between px-4 py-3.5 transition-colors hover:bg-gray-50"
              >
                <div className="flex items-center gap-3">
                  <span className="text-[15px] font-bold text-gray-900">
                    {group.groupName}
                  </span>
                  <span className="text-[13px] text-gray-500">
                    {group.students.length}명
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[15px] font-bold ${getColor(groupAvg)}`}>
                    평균 {groupAvg === null ? "-" : `${groupAvg}%`}
                  </span>
                  <svg
                    className={`h-4 w-4 h-4 w-4 text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-3">
                  {group.students.length === 0 ? (
                    <p className="text-[13px] text-gray-500">학생 없음</p>
                  ) : (
                    <ul className="space-y-3">
                      {group.students.map((student, index) => {
                        const isStudentOpen = openStudents[student.studentId] ?? false;
                        const absentCount = student.history.filter((h) => h.status === "absent").length;
                        const noRecordCount = student.history.filter((h) => h.status === null).length;
                        const visitBadge = getVisitBadge(student.visitType, student.visitEndDate, today);

                        return (
                          <li key={student.studentId}>
                            <button
                              type="button"
                              onClick={() => toggleStudent(student.studentId)}
                              className="flex w-full items-center gap-3 text-left"
                            >
                              <span className="w-5 text-center text-[13px] font-medium text-gray-500">
                                {index + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="mb-1 flex items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <span className="truncate text-[15px] font-semibold text-gray-900">
                                      {student.name}
                                    </span>
                                    {visitBadge && (
                                      <span
                                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-semibold ring-1 ${visitBadge.className}`}
                                      >
                                        {visitBadge.label}
                                      </span>
                                    )}
                                  </span>
                                  <span className={`shrink-0 text-[14px] font-bold ${getColor(student.percentage)}`}>
                                    {student.presentCount}/{student.eligibleWeeks}
                                    <span className="ml-1">
                                      ({student.percentage === null ? "-" : `${student.percentage}%`})
                                    </span>
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-gray-100">
                                  <div
                                    className={`h-2 rounded-full ${getBar(student.percentage)} transition-all`}
                                    style={{ width: `${student.percentage ?? 0}%` }}
                                  />
                                </div>
                                {student.note && (
                                  <p className="mt-1 truncate text-[13px] text-gray-500" title={student.note}>
                                    {student.note}
                                  </p>
                                )}
                              </div>
                              <svg
                                className={`h-3.5 w-3.5 shrink-0 text-gray-300 transition-transform ${isStudentOpen ? "rotate-180" : ""}`}
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={2}
                                stroke="currentColor"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
                              </svg>
                            </button>

                            {isStudentOpen && (
                              <div className="ml-8 mt-2 rounded-xl bg-gray-50 p-3">
                                {student.history.length === 0 ? (
                                  <p className="text-[13px] text-gray-500">
                                    아직 출석 기록이 없어요.
                                  </p>
                                ) : (
                                  <>
                                    <p className="mb-2 text-[13px] text-gray-500">
                                      출석 {student.presentCount} · 결석 {absentCount}
                                      {noRecordCount > 0 && ` · 기록 없음 ${noRecordCount}`}
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {student.history.map((h) => (
                                        <span
                                          key={h.date}
                                          className={`rounded-md px-2 py-1 text-[13px] font-medium ${
                                            h.status === "present"
                                              ? "bg-emerald-50 text-emerald-700"
                                              : h.status === "absent"
                                                ? "bg-gray-100 text-gray-500"
                                                : "bg-white text-gray-500 ring-1 ring-gray-200"
                                          }`}
                                        >
                                          {formatShort(h.date)}{" "}
                                          {h.status === "present" ? "✓" : h.status === "absent" ? "✗" : "–"}
                                        </span>
                                      ))}
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OfferingTable({
  weekDate,
  initialAmount,
  summary,
  summaryDetail,
  monthlyStats,
  yearlyStats,
  selectedYear,
  years,
  weekParam,
}: {
  weekDate: string;
  initialAmount: number;
  summary: {
    studentPresent: number;
    studentTotal: number;
    teacherPresent: number;
    teacherTotal: number;
  };
  summaryDetail: WeeklyAttendanceSummaryDetail;
  monthlyStats: MonthlyStat[];
  yearlyStats: GroupAttendanceStat[];
  selectedYear: number;
  years: number[];
  weekParam?: string;
}) {
  const [amount, setAmount] = useState(initialAmount);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalPresent = summary.studentPresent + summary.teacherPresent;
  const summaryText = formatAttendanceSummaryText(summaryDetail);

  function handleSave() {
    startTransition(async () => {
      const result = await saveOffering(weekDate, amount);
      setMessage(result.ok ? "저장했어요" : result.error ?? "저장하지 못했어요");
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-gray-200 bg-white p-3.5 text-center">
          <p className="text-[22px] font-bold text-gray-900">
            {summary.studentPresent}
            <span className="text-[13px] font-normal text-gray-500">/{summary.studentTotal}</span>
          </p>
          <p className="text-[13px] font-medium text-gray-500">학생</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3.5 text-center">
          <p className="text-[22px] font-bold text-gray-900">
            {summary.teacherPresent}
            <span className="text-[13px] font-normal text-gray-500">/{summary.teacherTotal}</span>
          </p>
          <p className="text-[13px] font-medium text-gray-500">교사</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3.5 text-center">
          <p className="text-[22px] font-bold text-gray-900">{totalPresent}</p>
          <p className="text-[13px] font-medium text-gray-500">합계</p>
        </div>
      </div>

      {/* 주일 출석 요약 — 교회로 넘기는 학생/교사 수 그대로 1탭 복사 (참관/OB/게스트 칸 없음) */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[14px] font-bold text-gray-700">주일 출석 요약 (복사용)</p>
          <CopyButton
            text={summaryText}
            label="출석 요약 복사"
            disabled={!summaryDetail.hasRecords}
            disabledHint="이 주일은 출석 기록이 아직 없어요"
          />
        </div>
        <p className="mt-2 break-keep rounded-xl bg-gray-50 px-3 py-2.5 text-[14px] leading-relaxed text-gray-700 ring-1 ring-gray-200">
          {summaryDetail.hasRecords
            ? summaryText
            : "이 주일 출석 기록이 아직 없어요. 반별 출석을 저장하면 여기에 요약이 만들어져요."}
        </p>
      </div>

      <div className="rounded-2xl border border-butter-200 bg-butter-100 p-4">
        <p className="text-[14px] font-bold text-ink-soft">이번 주 헌금</p>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] font-semibold text-honey-600">₩</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => { setAmount(Number(e.target.value) || 0); setMessage(null); }}
            className="w-full rounded-xl border border-butter-200 bg-white py-3 pl-9 pr-3 text-[22px] font-bold text-gray-900 focus:border-honey-500 focus:outline-none focus:ring-2 focus:ring-honey-100"
          />
        </div>
      </div>

      {message && (
        <p className={`text-center text-[14px] font-semibold ${message === "저장했어요" ? "text-emerald-600" : "text-rose-600"}`}>
          {message}
        </p>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={isPending}
        className="w-full rounded-2xl bg-gray-900 py-4 text-[16px] font-bold text-white transition-colors hover:bg-gray-800 active:scale-[0.99] disabled:opacity-60"
      >
        {isPending ? "저장 중…" : "헌금 저장"}
      </button>

      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <p className="mb-3 text-[16px] font-bold text-gray-900">최근 12개월</p>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={monthlyStats} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e9e5da" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} tickFormatter={(m) => m.slice(5)} />
            <YAxis yAxisId="left" tick={{ fontSize: 12 }} tickFormatter={(v) => `${v}명`} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} tickFormatter={(v) => `${v / 10000}만`} />
            <Tooltip
              formatter={(value, name) => {
                const num = typeof value === "number" ? value : Number(value ?? 0);
                if (name === "헌금") return [`${formatCurrency(num)} (합계)`, "헌금"];
                return [`${num}명`, "주간 평균"];
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line yAxisId="left" type="monotone" dataKey="attendance" stroke="#2f2a1f" strokeWidth={2} name="평균 출석" />
            <Line yAxisId="right" type="monotone" dataKey="offering" stroke="#b08b2e" strokeWidth={2} name="헌금" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <AttendanceStatSection
        yearlyStats={yearlyStats}
        selectedYear={selectedYear}
        years={years}
        weekParam={weekParam}
      />
    </div>
  );
}
