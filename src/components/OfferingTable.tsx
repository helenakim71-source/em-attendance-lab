"use client";

import type { MonthlyStat } from "@/lib/data";
import { useState, useTransition } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { saveOffering } from "@/app/actions";
import { CopyButton } from "@/components/CopyButton";
import { Spinner } from "@/components/Spinner";
import { formatCurrency } from "@/lib/dates";
import {
  formatAttendanceSummaryText,
  type WeeklyAttendanceSummaryDetail,
} from "@/lib/attendance-summary";

export function OfferingTable({
  weekDate,
  initialAmount,
  summaryDetail,
  monthlyStats,
}: {
  weekDate: string;
  initialAmount: number;
  summaryDetail: WeeklyAttendanceSummaryDetail;
  monthlyStats: MonthlyStat[];
}) {
  const [amount, setAmount] = useState(initialAmount);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const summaryText = formatAttendanceSummaryText(summaryDetail);

  function handleSave() {
    startTransition(async () => {
      const result = await saveOffering(weekDate, amount);
      setMessage(result.ok ? "저장했어요" : result.error ?? "저장하지 못했어요");
    });
  }

  return (
    <div className="space-y-3">
      {/* 주일 출석 요약 — 1줄 + 복사 */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-gray-500">주일 출석 요약</p>
          <p className="mt-0.5 break-keep text-[14px] font-semibold text-gray-800">
            {summaryDetail.hasRecords ? summaryText : "이 주일 출석 기록이 아직 없어요."}
          </p>
        </div>
        <CopyButton
          text={summaryText}
          label="복사"
          disabled={!summaryDetail.hasRecords}
          className="shrink-0"
        />
      </div>

      {/* 이번 주 헌금 입력 · 저장 */}
      <div className="rounded-2xl border border-butter-200 bg-butter-100 p-4">
        <label htmlFor="offering-amount" className="text-[14px] font-bold text-ink-soft">
          이번 주 헌금
        </label>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] font-semibold text-honey-600">
            ₩
          </span>
          <input
            id="offering-amount"
            type="number"
            inputMode="numeric"
            value={amount}
            onChange={(e) => { setAmount(Number(e.target.value) || 0); setMessage(null); }}
            className="w-full rounded-xl border border-butter-200 bg-white py-3 pl-9 pr-3 text-[22px] font-bold text-gray-900 focus:border-honey-500 focus:outline-none focus:ring-2 focus:ring-honey-100"
          />
        </div>

        {message && (
          <p className={`mt-2 text-center text-[14px] font-semibold ${message === "저장했어요" ? "text-emerald-600" : "text-rose-600"}`}>
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gray-900 py-4 text-[16px] font-bold text-white transition-colors hover:bg-gray-800 active:scale-[0.99] disabled:opacity-60"
        >
          {isPending && <Spinner />}
          {isPending ? "저장 중…" : "헌금 저장"}
        </button>
      </div>

      {/* 최근 12개월 헌금 · 평균 출석 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <p className="mb-3 text-[16px] font-bold text-gray-900">최근 12개월 헌금 · 평균 출석</p>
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
    </div>
  );
}
