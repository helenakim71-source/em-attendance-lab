"use client";

import { useState } from "react";
import type { ReportData } from "@/lib/report";
import { YearSwitcher } from "@/components/YearSwitcher";
import { NewFriendBadges } from "@/components/NewFriendBadges";
import { GradeReport } from "./GradeReport";
import { GroupRateReport } from "./GroupRateReport";
import { OfferingReportView } from "./OfferingReportView";

const TABS = [
  { key: "grade", label: "학년별 정리" },
  { key: "groupRate", label: "담임별·출석률" },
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5">
        <YearSwitcher
          years={years}
          selectedYear={data.year}
          currentYear={currentYear}
          basePath="/report"
          ariaLabel="리포트 연도 선택"
        />
        <span className="ml-auto text-[13px] font-medium text-gray-500">
          {data.year === currentYear ? `현재 연도 (${currentYear})` : `현재 연도는 ${currentYear}년`}
        </span>
      </div>

      {/* 새친구 체크리스트 배지 — 연락처 없음 / 밴드 미초대 (누르면 해당 목록) */}
      <NewFriendBadges summary={data.newFriends} />

      {/* 상단: 리포트 소개 + 원클릭 엑셀 다운로드 */}
      <div className="rounded-2xl border border-butter-200 bg-butter-100 p-4">
        <p className="text-[13px] font-semibold text-ink-soft">
          {data.year}년 · 기준일 {data.generatedAt}
        </p>
        <h2 className="mt-1 text-[20px] font-bold text-gray-900">EM 어린이부서 리포트</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">
          학년별·담임별 명단, 출석률, 헌금 집계를 한눈에 보고 엑셀로 내려받으세요.
        </p>
        <button
          type="button"
          onClick={handleExport}
          disabled={busy}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gray-900 py-4 text-[16px] font-bold text-white transition-colors hover:bg-gray-800 active:scale-[0.99] disabled:opacity-60"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
            />
          </svg>
          {busy ? "엑셀 만드는 중…" : "엑셀 다운로드"}
        </button>
        {exportMsg && (
          <p className="mt-1.5 text-center text-[13px] text-gray-500">{exportMsg}</p>
        )}
      </div>

      {/* 3개 탭 */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-gray-100 p-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl py-2.5 text-[14px] font-semibold transition-colors ${
              tab === t.key
                ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200"
                : "text-gray-500 hover:text-gray-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!data.talentAvailable && (
        <p className="rounded-2xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-gray-600">
          talent_logs 테이블이 아직 없어 달란트는 0으로 표시돼요. Supabase에 테이블을
          만들면 자동으로 반영돼요.
        </p>
      )}

      {tab === "grade" && <GradeReport data={data} />}
      {tab === "groupRate" && <GroupRateReport data={data} />}
      {tab === "offering" && <OfferingReportView data={data} />}
    </div>
  );
}
