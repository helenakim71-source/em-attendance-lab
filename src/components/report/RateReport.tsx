"use client";

import { useMemo, useState } from "react";
import { averageRate, rateTextColor } from "@/lib/attendance";
import { groupTeacherLabel } from "@/lib/groups";
import {
  RATE_SORT_OPTIONS,
  buildRateGroupSummary,
  filterAndSortRateRows,
  filterForAverage,
  type RateSortKey,
  type ReportData,
} from "@/lib/report";
import { VisitBadge } from "@/components/VisitBadge";
import { isExcludedFromAverage } from "@/lib/visitors";
import { FirstVisitCell, RateBadge, TableShell, Td, Th, TalentCell } from "./shared";

export function RateReport({ data }: { data: ReportData }) {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState("ALL");
  const [sort, setSort] = useState<RateSortKey>("rateDesc");
  // 단기 방문·1회 체험은 평균 출석률 계산에서 자동 제외 (기본 ON). 목록에는 배지와 함께 계속 표시
  const [excludeVisitors, setExcludeVisitors] = useState(true);
  const today = data.generatedAt;

  const excludedCount = useMemo(
    () => data.students.filter((s) => isExcludedFromAverage(s.visitType)).length,
    [data.students]
  );
  const counted = useMemo(
    () => (excludeVisitors ? filterForAverage(data.students) : data.students),
    [data.students, excludeVisitors]
  );
  const summary = useMemo(() => buildRateGroupSummary(counted), [counted]);
  const overallAvg = useMemo(
    () => averageRate(counted.map((s) => s.percentage)),
    [counted]
  );
  const rows = useMemo(
    () => filterAndSortRateRows(data.students, { groupId, query, sort }),
    [data.students, groupId, query, sort]
  );

  const groupOptions = summary.map((s) => ({ value: s.groupId, label: s.short }));

  return (
    <div className="space-y-3">
      {/* 그룹별 평균 요약 카드 */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-stone-900 p-2.5 text-center">
          <p className="text-[11px] font-medium text-stone-300">전체 평균</p>
          <p className="mt-0.5 text-base font-bold text-white">
            {overallAvg === null ? "-" : `${overallAvg}%`}
          </p>
          <p className="text-[10px] text-stone-400">
            {counted.length}명{excludedCount > 0 && excludeVisitors ? ` · 제외 ${excludedCount}` : ""}
          </p>
        </div>
        {summary.map((s) => (
          <div
            key={s.groupId}
            className="rounded-xl bg-white p-2.5 text-center shadow-sm ring-1 ring-stone-200/60"
          >
            <p className="text-[11px] font-semibold text-stone-500">{s.short}</p>
            <p className={`mt-0.5 text-base font-bold ${rateTextColor(s.avgPct)}`}>
              {s.avgPct === null ? "-" : `${s.avgPct}%`}
            </p>
            <p className="text-[10px] text-stone-400">{s.count}명</p>
          </div>
        ))}
      </div>

      <p className="rounded-xl bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800 ring-1 ring-sky-100">
        📅 출석률 = 출석 횟수 ÷ <b>첫 방문일 이후</b> 기록 주수. 첫 방문일이 없는 학생은{" "}
        {data.generatedAt.slice(0, 4)}년 기록 주수({data.weeks.length}주) 전체가 분모예요.
        분모가 0주면 - 로 표시돼요. <b>단기 방문·1회 체험</b> 학생은 평균 출석률에서 자동
        제외되고, 아래 목록에는 배지와 함께 보여요.
      </p>

      {/* 단기·1회 방문 평균 제외 토글 (기본 제외) */}
      <label className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs shadow-sm ring-1 ring-stone-200/60">
        <span className="font-medium text-stone-600">
          단기·1회 방문 평균 제외
          <span className="ml-1 font-normal text-stone-400">
            (전체·반별 평균에서 빼기{excludedCount > 0 ? ` · ${excludedCount}명` : ""})
          </span>
        </span>
        <input
          type="checkbox"
          checked={excludeVisitors}
          onChange={(e) => setExcludeVisitors(e.target.checked)}
          aria-label="단기·1회 방문 평균 제외"
          className="h-4 w-4 shrink-0 accent-amber-500"
        />
      </label>

      {/* 검색 · 반 필터 · 정렬 */}
      <div className="space-y-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200/60">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="🔍 이름으로 검색"
          className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
        />
        <div className="flex gap-2">
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="flex-1 rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs focus:border-amber-400 focus:outline-none"
            aria-label="반 필터"
          >
            <option value="ALL">전체 반</option>
            {groupOptions.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as RateSortKey)}
            className="flex-1 rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs focus:border-amber-400 focus:outline-none"
            aria-label="정렬"
          >
            {RATE_SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-[11px] text-stone-400">
          {data.students.length}명 중 {rows.length}명 표시
        </p>
      </div>

      <TableShell title="학생별 출석률" subtitle="분모 = 첫 방문일 이후 기록 주수">
        <table className="w-full min-w-[620px] text-left text-xs">
          <thead className="bg-stone-50 text-[11px] text-stone-500">
            <tr>
              <Th>이름</Th>
              <Th>반</Th>
              <Th>학년</Th>
              <Th align="right">출석률</Th>
              <Th align="right">출석/분모</Th>
              <Th align="right">달란트</Th>
              <Th>첫 방문일</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="font-semibold text-stone-800">
                  <div className="flex items-center gap-1.5">
                    <span>{r.displayName}</span>
                    <VisitBadge visitType={r.visitType} visitEndDate={r.visitEndDate} today={today} />
                  </div>
                  {r.note && (
                    <div
                      className="max-w-[200px] truncate text-[10px] font-normal text-stone-400"
                      title={r.note}
                    >
                      {r.note}
                    </div>
                  )}
                </Td>
                <Td className="text-stone-600">{groupTeacherLabel(r.groupId, r.teacher)}</Td>
                <Td className="text-stone-600">{r.gradeLabel || "-"}</Td>
                <Td align="right">
                  <RateBadge
                    percentage={r.percentage}
                    present={r.presentCount}
                    eligible={r.eligibleWeeks}
                  />
                </Td>
                <Td align="right" className="text-stone-500">
                  {r.presentCount}/{r.eligibleWeeks}
                  {r.excludedWeeks > 0 && (
                    <span className="ml-1 text-[10px] text-amber-600">
                      (그 전 {r.excludedWeeks}주 제외)
                    </span>
                  )}
                </Td>
                <Td align="right">
                  <TalentCell total={r.totalTalent} />
                </Td>
                <Td>
                  <FirstVisitCell date={r.firstVisitDate} />
                </Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-stone-400">
                  조건에 맞는 학생이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
