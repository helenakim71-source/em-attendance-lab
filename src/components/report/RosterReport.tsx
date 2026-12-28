"use client";

import { useMemo, useState } from "react";
import {
  filterTalentLogsByYear,
  rateTextColor,
  sumTalentLogs,
} from "@/lib/attendance";
import { groupShortLabel, isRegularGroup } from "@/lib/groups";
import {
  RATE_SORT_OPTIONS,
  buildGradeSummary,
  buildGroupSummary,
  buildRegularRateOverall,
  filterRosterRows,
  type RateSortKey,
  type ReportData,
  type ReportStudentRow,
} from "@/lib/report";
import type { Student, TalentLog } from "@/lib/types";
import { StudentDetailSheet } from "@/components/StudentDetailSheet";
import { Td, Th, TalentCell } from "./shared";

type Mode = "group" | "grade";

function SummaryCard({
  active,
  onClick,
  title,
  sub,
  count,
  avgPct,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  sub?: string | null;
  count: number;
  avgPct: number | null;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-w-0 rounded-2xl border px-2 py-2.5 text-center transition-colors active:scale-[0.98] ${
        active
          ? "border-honey-300 bg-honey-100 ring-1 ring-honey-300"
          : "border-gray-200 bg-white hover:bg-gray-50"
      }`}
    >
      <p className="truncate text-[14px] font-bold leading-tight text-gray-900">
        {title}
        {sub && (
          <span className="ml-1 text-[12px] font-medium text-gray-500">{sub}</span>
        )}
      </p>
      <p className="mt-1 whitespace-nowrap text-[13px] font-semibold leading-tight text-gray-700">
        {count}명 <span className="text-butter-300">·</span>{" "}
        <span className={rateTextColor(avgPct)}>
          {avgPct === null ? "-" : `${avgPct}%`}
        </span>
      </p>
    </button>
  );
}

/**
 * 리포트 '명단' 탭.
 * 상단 [반별] | [학년별] 전환 → 반별(A~E) / 학년별(1~6학년) 요약 카드를 누르면 아래 명단이 그 반·학년으로 필터돼요.
 * 정규 반 A~E 활성 학생만 표시하고, G(방문·단기·1회)·H(Alumni)·N(신규)은 제외해요.
 * 이름을 누르면 기존 상세 시트(메모·연락처·출석·달란트)가 열려요.
 */
export function RosterReport({ data }: { data: ReportData }) {
  const [mode, setMode] = useState<Mode>("group");
  const [groupId, setGroupId] = useState<string>("ALL");
  const [grade, setGrade] = useState<number | null>(null);
  const [sort, setSort] = useState<RateSortKey>("name");
  const [sheetStudentId, setSheetStudentId] = useState<string | null>(null);
  // 상세 시트에서 달란트를 추가·삭제하면 명단의 달란트 열도 바로 맞춰요.
  const [logsByStudent, setLogsByStudent] = useState<Record<string, TalentLog[]>>(
    () => Object.fromEntries(data.students.map((s) => [s.id, s.talentLogs]))
  );

  const overall = useMemo(() => buildRegularRateOverall(data.students), [data.students]);
  const groupSummary = useMemo(
    () => buildGroupSummary(data.students, data.groupTeachers, data.year),
    [data.students, data.groupTeachers, data.year]
  );
  // 해당 연도 인원이 0명인 반 카드는 자동 숨김 (예: 2027년 B반 0명)
  const visibleGroupSummary = useMemo(
    () => groupSummary.filter((g) => g.count > 0),
    [groupSummary]
  );
  const gradeSummary = useMemo(() => buildGradeSummary(data.students), [data.students]);

  // 정규 A~E 학생 전원 (달란트는 로컬 변경 반영)
  const rosterStudents = useMemo<ReportStudentRow[]>(() => {
    return data.students
      .filter((s) => isRegularGroup(s.groupId))
      .map((r) => {
        const logs = logsByStudent[r.id] ?? r.talentLogs;
        const yearLogs = filterTalentLogsByYear(logs, data.year);
        const extraTalent = sumTalentLogs(yearLogs);
        return {
          ...r,
          talentLogs: logs,
          extraTalent,
          totalTalent: r.attendanceTalent + extraTalent,
        };
      });
  }, [data.students, data.year, logsByStudent]);

  const rows = useMemo(
    () =>
      filterRosterRows(rosterStudents, {
        groupId: mode === "group" ? groupId : null,
        grade: mode === "grade" ? grade : null,
        sort,
      }),
    [rosterStudents, mode, groupId, grade, sort]
  );

  const filteredByGroup = mode === "group" && groupId !== "ALL";
  const filteredByGrade = mode === "grade" && grade !== null;
  const middleHeader = filteredByGroup ? "학년" : filteredByGrade ? "반" : "학년/반";

  function switchMode(next: Mode) {
    setMode(next);
    setGroupId("ALL");
    setGrade(null);
  }

  const sheetRow = sheetStudentId
    ? rosterStudents.find((r) => r.id === sheetStudentId) ?? null
    : null;

  function sheetStudent(row: ReportStudentRow): Student {
    return {
      id: row.id,
      groupId: row.groupId as Student["groupId"],
      name: row.rawName,
      grade: row.gradeRaw,
      dob: row.dob,
      contactInfo: row.contactInfo,
      firstVisitDate: row.firstVisitDate,
      visitType: row.visitType,
      visitEndDate: row.visitEndDate,
      note: row.note,
      bandInvitedAt: null,
    };
  }

  const segmentClass = (active: boolean) =>
    `rounded-xl py-2.5 text-[14px] font-semibold transition-colors active:scale-[0.98] ${
      active
        ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200"
        : "text-gray-500 hover:text-gray-900"
    }`;

  return (
    <div className="space-y-3">
      {/* [반별] | [학년별] 전환 세그먼트 */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-gray-100 p-1.5" role="group" aria-label="명단 보기 기준">
        <button
          type="button"
          onClick={() => switchMode("group")}
          aria-pressed={mode === "group"}
          className={segmentClass(mode === "group")}
        >
          반별
        </button>
        <button
          type="button"
          onClick={() => switchMode("grade")}
          aria-pressed={mode === "grade"}
          className={segmentClass(mode === "grade")}
        >
          학년별
        </button>
      </div>

      {/* 요약 카드 — 누르면 아래 명단 필터 (다시 누르거나 '전체' 카드를 누르면 전체) */}
      <div className="grid grid-cols-3 gap-2">
        <SummaryCard
          active={
            mode === "group" ? groupId === "ALL" : grade === null
          }
          onClick={() => {
            setGroupId("ALL");
            setGrade(null);
          }}
          title="전체"
          sub="정규 A~E"
          count={overall.count}
          avgPct={overall.avgPct}
        />
        {mode === "group"
          ? visibleGroupSummary.map((g) => (
              <SummaryCard
                key={g.groupId}
                active={groupId === g.groupId}
                onClick={() =>
                  setGroupId((prev) => (prev === g.groupId ? "ALL" : g.groupId))
                }
                title={g.label}
                sub={g.teacher}
                count={g.count}
                avgPct={g.avgPct}
              />
            ))
          : gradeSummary.map((g) => (
              <SummaryCard
                key={g.grade}
                active={grade === g.grade}
                onClick={() => setGrade((prev) => (prev === g.grade ? null : g.grade))}
                title={g.label}
                count={g.count}
                avgPct={g.avgPct}
              />
            ))}
      </div>

      <p className="px-1.5 text-[13px] leading-relaxed text-gray-500">
        출석률 = 출석 ÷ 첫 방문일 이후 기록 주수 ({data.year}년 {data.weeks.length}주) · 정규 반
        A~E {overall.count}명 기준
        {overall.excludedCount > 0 ? ` (단기·1회 방문 ${overall.excludedCount}명 제외)` : ""} · G
        방문·단기 제외
        {data.rosterBasis === "snapshot" ? ` · ${data.year}년 마지막 출석 기록 기준 반 편성` : ""}
      </p>

      {/* 정렬 */}
      <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5">
        <span className="shrink-0 text-[13px] font-semibold text-gray-600">정렬</span>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as RateSortKey)}
          className="flex-1 rounded-xl border border-gray-200 bg-white px-2.5 py-2.5 text-[13px] focus:border-gray-900 focus:outline-none"
          aria-label="정렬"
        >
          {RATE_SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {/* 명단 표 — 390px에서 가로 스크롤 없이 4열 고정 */}
      <div className="rounded-2xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-1 border-b border-gray-100 px-3.5 py-3">
          <p className="text-[15px] font-bold text-gray-900">명단 ({rows.length}명)</p>
          <p className="text-[13px] text-gray-500">
            {filteredByGroup
              ? groupShortLabel(groupId)
              : filteredByGrade
                ? `${grade}학년`
                : "정규 A~E"}
          </p>
        </div>
        <table className="w-full table-fixed text-left text-[13px]">
          {/* 390px 균형 비율: 이름 ~28% · 학년/반 ~20% · 출석률 ~32% · 달란트 ~20% */}
          <colgroup>
            <col className="w-[28%]" />
            <col className="w-[20%]" />
            <col className="w-[32%]" />
            <col className="w-[20%]" />
          </colgroup>
          <thead className="bg-gray-50 text-[13px] text-gray-500">
            <tr>
              <Th tight>이름</Th>
              <Th tight>{middleHeader}</Th>
              <Th tight align="right">
                출석률
              </Th>
              <Th tight align="right">
                달란트
              </Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.id} className="transition-colors active:bg-honey-50">
                <Td tight>
                  <button
                    type="button"
                    onClick={() => setSheetStudentId(r.id)}
                    title="상세 보기 (메모·연락처)"
                    className="inline-flex max-w-full items-center gap-0.5 rounded-md text-left text-[14px] font-semibold text-gray-900 underline-offset-2 active:bg-honey-100 hover:underline"
                  >
                    <span className="min-w-0 truncate">{r.displayName}</span>
                    <svg
                      className="h-3.5 w-3.5 shrink-0 text-gray-300"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2.2}
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                    </svg>
                  </button>
                </Td>
                <Td tight>
                  {filteredByGroup ? (
                    <span className="text-gray-600">{r.gradeLabel || "-"}</span>
                  ) : filteredByGrade ? (
                    <span className="text-gray-600">{groupShortLabel(r.groupId)}</span>
                  ) : (
                    <span className="block leading-tight">
                      <span className="block text-[13px] text-gray-700">
                        {r.gradeLabel || "-"}
                      </span>
                      <span className="block text-[12px] text-gray-400">
                        {groupShortLabel(r.groupId)}
                      </span>
                    </span>
                  )}
                </Td>
                <Td tight align="right">
                  <span className="inline-flex items-baseline justify-end gap-0.5 whitespace-nowrap">
                    <span
                      className={`text-[14px] font-bold ${rateTextColor(r.percentage)}`}
                    >
                      {r.percentage === null ? "-" : `${r.percentage}%`}
                    </span>
                    <span className="text-[12px] font-normal text-gray-500">
                      ({r.presentCount}/{r.eligibleWeeks})
                    </span>
                  </span>
                </Td>
                <Td tight align="right">
                  <TalentCell total={r.totalTalent} />
                </Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-gray-500">
                  조건에 맞는 학생이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="px-1.5 text-[13px] leading-relaxed text-gray-500">
        ※ {data.year}년 기준 학년(2027 DB값 보정) · 이름을 누르면 상세 시트(메모·연락처·출석·달란트) ·
        달란트 = 출석 + 추가 · 정규 반 A~E만 집계(G 방문·단기·1회 제외) · G·N 방문은 달란트 제외(정규반
        등록 시 자동 반영)
      </p>

      {/* 학생 상세 · 달란트 바텀시트 */}
      {sheetRow && (
        <StudentDetailSheet
          key={sheetRow.id}
          student={sheetStudent(sheetRow)}
          stat={{
            studentId: sheetRow.id,
            presentCount: sheetRow.presentCount,
            absentCount: sheetRow.absentCount,
            noRecordCount: sheetRow.noRecordCount,
            eligibleWeeks: sheetRow.eligibleWeeks,
            totalWeeks: sheetRow.totalWeeks,
            excludedWeeks: sheetRow.excludedWeeks,
            percentage: sheetRow.percentage,
            history: sheetRow.history,
          }}
          logs={sheetRow.talentLogs}
          year={data.year}
          today={data.generatedAt}
          groupId={sheetRow.groupId}
          talentAvailable={data.talentAvailable}
          onClose={() => setSheetStudentId(null)}
          onLogAdded={(log) =>
            setLogsByStudent((prev) => ({
              ...prev,
              [sheetRow.id]: [log, ...(prev[sheetRow.id] ?? sheetRow.talentLogs)],
            }))
          }
          onLogDeleted={(id) =>
            setLogsByStudent((prev) => ({
              ...prev,
              [sheetRow.id]: (prev[sheetRow.id] ?? sheetRow.talentLogs).filter(
                (log) => log.id !== id
              ),
            }))
          }
        />
      )}
    </div>
  );
}
