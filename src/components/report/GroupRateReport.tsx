"use client";

import { useMemo, useState } from "react";
import { rateTextColor } from "@/lib/attendance";
import { groupTeacherLabel, isRegularGroup } from "@/lib/groups";
import {
  RATE_SORT_OPTIONS,
  buildRateGroupSummary,
  buildRegularRateOverall,
  filterAndSortRateRows,
  filterForAverage,
  type RateSortKey,
  type ReportData,
} from "@/lib/report";
import { VisitBadge } from "@/components/VisitBadge";
import { getGroupStyle } from "@/lib/group-styles";
import { isExcludedFromAverage } from "@/lib/visitors";
import { FirstVisitCell, RateBadge, TableShell, Td, Th, TalentCell } from "./shared";

/**
 * 담임별·출석률 탭 (기존 '담임별 정리' + '출석률' 통합).
 * 상단: 정규 반(A~E) 평균 요약 카드 (전체 평균 + A~E 5개 = 2줄×3칸).
 * 아래: 학생별 출석률·달란트 표 (검색·반 필터·정렬).
 * G반(방문)·H반(Alumni)·N반(신규)은 요약·전체 평균에서 제외하고 목록에서도 기본 숨김.
 */
export function GroupRateReport({ data }: { data: ReportData }) {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState("ALL");
  const [sort, setSort] = useState<RateSortKey>("rateDesc");
  // 단기 방문·1회 체험은 평균 출석률 계산에서 자동 제외 (기본 ON). 목록에는 배지와 함께 계속 표시
  const [excludeVisitors, setExcludeVisitors] = useState(true);
  // 비정규 반(G 방문·H Alumni·N 신규) 목록 포함 여부 (기본 숨김 = 정규 반 A~E만 표시)
  const [includeNonRegular, setIncludeNonRegular] = useState(false);
  const today = data.generatedAt;

  const regularStudents = useMemo(
    () => data.students.filter((s) => isRegularGroup(s.groupId)),
    [data.students]
  );
  const excludedCount = useMemo(
    () => regularStudents.filter((s) => isExcludedFromAverage(s.visitType)).length,
    [regularStudents]
  );
  const counted = useMemo(
    () => (excludeVisitors ? filterForAverage(regularStudents) : regularStudents),
    [regularStudents, excludeVisitors]
  );
  const summary = useMemo(() => buildRateGroupSummary(counted), [counted]);
  const overall = useMemo(() => buildRegularRateOverall(counted), [counted]);

  const listSource = includeNonRegular ? data.students : regularStudents;
  const rows = useMemo(
    () => filterAndSortRateRows(listSource, { groupId, query, sort }),
    [listSource, groupId, query, sort]
  );

  const groupOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { value: string; label: string }[] = [];
    listSource.forEach((s) => {
      if (seen.has(s.groupId)) return;
      seen.add(s.groupId);
      options.push({ value: s.groupId, label: s.groupShort });
    });
    return options;
  }, [listSource]);

  function toggleNonRegular(checked: boolean) {
    setIncludeNonRegular(checked);
    if (!checked && groupId !== "ALL" && !isRegularGroup(groupId)) {
      setGroupId("ALL");
    }
  }

  return (
    <div className="space-y-3">
      {/* 정규 반(A~E) 평균 요약 카드 — 전체 평균 + A~E 5개 = 2줄×3칸 */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-butter-200 bg-butter-100 p-3 text-center">
          <p className="text-[13px] font-bold text-ink-soft">전체 평균</p>
          <p className="mt-1 text-[19px] font-bold text-honey-700">
            {overall.avgPct === null ? "-" : `${overall.avgPct}%`}
          </p>
          <p className="text-[13px] text-ink-soft">
            {overall.count}명
            {excludedCount > 0 && excludeVisitors ? ` · 제외 ${excludedCount}` : ""}
          </p>
        </div>
        {summary.map((s) => {
          const style = getGroupStyle(s.groupId);
          return (
            <div
              key={s.groupId}
              className={`rounded-2xl border p-3 text-center ${style.borderColor} ${style.bgColor}`}
            >
              <p className={`text-[13px] font-bold ${style.color}`}>{s.short}</p>
              <p className={`mt-1 text-[19px] font-bold ${rateTextColor(s.avgPct)}`}>
                {s.avgPct === null ? "-" : `${s.avgPct}%`}
              </p>
              <p className="truncate text-[13px] text-gray-600">
                {s.count}명{s.teacher ? ` · ${s.teacher}` : ""}
              </p>
            </div>
          );
        })}
      </div>

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-[13px] leading-relaxed text-gray-600">
        출석률 = 출석 횟수 ÷ <b>첫 방문일 이후</b> 기록 주수. 첫 방문일이 없는 학생은{" "}
        {data.generatedAt.slice(0, 4)}년 기록 주수({data.weeks.length}주) 전체가 분모예요.
        분모가 0주면 - 로 표시돼요. 요약 카드·전체 평균은 <b>정규 반(A~E)</b>만 계산하고{" "}
        <b>G반(방문)·H반(Alumni)</b>는 제외해요. <b>단기 방문·1회 체험</b> 학생은 평균에서
        자동 제외되고, 목록에는 배지와 함께 보여요. 학년은 2027학년 기준 DB 값을{" "}
        {data.year}년 기준으로 보정해 표시해요.
      </p>

      {/* 평균 제외 토글 + 비정규 반 목록 포함 토글 */}
      <div className="space-y-1.5">
        <label className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-3 text-[13px] border border-gray-200">
          <span className="font-medium text-gray-700">
            단기·1회 방문 평균 제외
            <span className="ml-1 font-normal text-gray-500">
              (정규 반 평균에서 빼기{excludedCount > 0 ? ` · ${excludedCount}명` : ""})
            </span>
          </span>
          <input
            type="checkbox"
            checked={excludeVisitors}
            onChange={(e) => setExcludeVisitors(e.target.checked)}
            aria-label="단기·1회 방문 평균 제외"
            className="h-4 w-4 shrink-0 accent-honey-600"
          />
        </label>
        <label className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-3 text-[13px] border border-gray-200">
          <span className="font-medium text-gray-700">
            G반(방문) · H반(Alumni) · N반(신규) 목록에 포함
            <span className="ml-1 font-normal text-gray-500">(기본 숨김 · 평균에는 넣지 않아요)</span>
          </span>
          <input
            type="checkbox"
            checked={includeNonRegular}
            onChange={(e) => toggleNonRegular(e.target.checked)}
            aria-label="G반·H반·N반 목록에 포함"
            className="h-4 w-4 shrink-0 accent-honey-600"
          />
        </label>
      </div>

      {/* 검색 · 반 필터 · 정렬 */}
      <div className="space-y-2.5 rounded-2xl bg-white p-3.5 border border-gray-200">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="이름으로 검색"
          className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
        />
        <div className="flex gap-2">
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="flex-1 rounded-xl border border-gray-200 bg-white px-2.5 py-2.5 text-[13px] focus:border-gray-900 focus:outline-none"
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
        <p className="text-[13px] text-gray-500">
          {listSource.length}명 중 {rows.length}명 표시
        </p>
      </div>

      <TableShell
        title={`학생별 출석률 (${rows.length}명)`}
        subtitle="반 → 담임 · 분모 = 첫 방문일 이후 기록 주수"
      >
        <table className="w-full min-w-[700px] text-left text-[13px]">
          <thead className="bg-gray-50 text-[13px] text-gray-500">
            <tr>
              <Th>이름</Th>
              <Th>반/담임</Th>
              <Th>학년</Th>
              <Th align="right">출석률</Th>
              <Th align="right">출석/분모</Th>
              <Th align="right">달란트</Th>
              <Th>첫 방문일</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="text-[14px] font-semibold text-gray-900">
                  <div className="flex items-center gap-1.5">
                    <span>{r.displayName}</span>
                    <VisitBadge visitType={r.visitType} visitEndDate={r.visitEndDate} today={today} />
                  </div>
                  {r.note && (
                    <div
                      className="max-w-[200px] truncate text-[13px] font-normal text-gray-500"
                      title={r.note}
                    >
                      {r.note}
                    </div>
                  )}
                </Td>
                <Td className="text-gray-600">{groupTeacherLabel(r.groupId, r.teacher)}</Td>
                <Td className="text-gray-600">{r.gradeLabel || "-"}</Td>
                <Td align="right">
                  <RateBadge
                    percentage={r.percentage}
                    present={r.presentCount}
                    eligible={r.eligibleWeeks}
                  />
                </Td>
                <Td align="right" className="text-gray-500">
                  {r.presentCount}/{r.eligibleWeeks}
                  {r.excludedWeeks > 0 && (
                    <span className="ml-1 text-[13px] text-gray-500">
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
                <td colSpan={7} className="px-3 py-6 text-center text-gray-500">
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
