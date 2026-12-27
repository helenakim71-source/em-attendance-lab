"use client";

import { useState } from "react";
import type { ReportData } from "@/lib/report";
import { YearSwitcher } from "@/components/YearSwitcher";
import { NewFriendBadges } from "@/components/NewFriendBadges";
import { GradeReport } from "./GradeReport";
import { GroupReport } from "./GroupReport";
import { RateReport } from "./RateReport";
import { OfferingReportView } from "./OfferingReportView";

const TABS = [
  { key: "grade", label: "학년별 정리" },
  { key: "group", label: "담임별 정리" },
  { key: "rate", label: "출석률" },
  { key: "offering", label: "헌금 집계" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function ReportView({
  data,
  years,
  currentYear,
}: {
  data: ReportData;
  years: number[];
  currentYear: number;
}) {
  const [tab, setTab] = useState<TabKey>("grade");
  const [busy, setBusy] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  async function handleExport() {
    setBusy(true);
    setExportMsg(null);
    try {
      const { downloadReportWorkbook } = await import("@/lib/xlsx-report");
      await downloadReportWorkbook(data);
      setExportMsg("엑셀 파일을 내려받았어요.");
    } catch (e) {
      console.error("Excel export failed", e);
      setExportMsg("엑셀 파일을 만들지 못했어요. 잠시 뒤 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* 연도 선택 칩 (2026 · 2027) — 출석률·달란트·헌금·엑셀 모두 이 연도 기준 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-stone-200/60">
        <YearSwitcher
          years={years}
          selectedYear={data.year}
          currentYear={currentYear}
          basePath="/report"
          ariaLabel="리포트 연도 선택"
        />
        <span className="ml-auto text-[11px] font-medium text-stone-400">
          {data.year === currentYear ? `현재 연도 (${currentYear})` : `현재 연도는 ${currentYear}년`}
        </span>
      </div>

      {/* 새친구 체크리스트 배지 — 연락처 없음 / 밴드 미초대 (누르면 해당 목록) */}
      <NewFriendBadges summary={data.newFriends} />

      {/* 상단: 리포트 소개 + 원클릭 엑셀 다운로드 */}
      <div className="rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-4 text-white shadow-lg shadow-amber-200/40">
        <p className="text-xs font-medium text-amber-100">
          {data.year}년 · 기준일 {data.generatedAt}
        </p>
        <h2 className="mt-0.5 text-lg font-bold">EM 어린이부서 리포트</h2>
        <p className="mt-1 text-xs text-amber-100/90">
          학년별·담임별 명단, 출석률, 헌금 집계를 한눈에 보고 엑셀(.xlsx)로 내려받으세요.
        </p>
        <button
          type="button"
          onClick={handleExport}
          disabled={busy}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-bold text-amber-700 shadow-sm transition-colors hover:bg-amber-50 active:scale-[0.99] disabled:opacity-70"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
            />
          </svg>
          {busy ? "엑셀 만드는 중…" : "엑셀 다운로드 (.xlsx)"}
        </button>
        {exportMsg && (
          <p className="mt-1.5 text-center text-[11px] text-white/90">{exportMsg}</p>
        )}
      </div>

      {/* 4개 탭 */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-200/70 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              tab === t.key
                ? "bg-white text-amber-700 shadow-sm"
                : "text-stone-500 hover:text-stone-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!data.talentAvailable && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          talent_logs 테이블이 아직 없어 달란트는 0으로 표시돼요. Supabase에 테이블을
          만들면 자동으로 반영돼요.
        </p>
      )}

      {tab === "grade" && <GradeReport data={data} />}
      {tab === "group" && <GroupReport data={data} />}
      {tab === "rate" && <RateReport data={data} />}
      {tab === "offering" && <OfferingReportView data={data} />}
    </div>
  );
}
