"use client";

import { useState } from "react";
import { saveSundayDuty } from "@/app/actions";
import { addDays, formatMonthDay } from "@/lib/dates";
import type { SundayDuty } from "@/lib/types";

type DutyForm = {
  openingPrayer: string;
  offeringPrayer: string;
};

function toForm(duty?: SundayDuty | null): DutyForm {
  return {
    openingPrayer: duty?.openingPrayer ?? "",
    offeringPrayer: duty?.offeringPrayer ?? "",
  };
}

function isBlank(value: string | null | undefined): boolean {
  return !(value ?? "").trim();
}

function UnassignedBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[13px] font-semibold text-gray-600 ring-1 ring-gray-200">
      미배정
    </span>
  );
}

function DutyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-gray-100 py-2.5 last:border-b-0">
      <span className="w-[88px] shrink-0 text-[13px] font-semibold text-gray-500">{label}</span>
      <span className="min-w-0 flex-1 text-right text-[14px] font-medium text-gray-800">{children}</span>
    </div>
  );
}

/**
 * 주일 담당판 (/notice 상단 카드).
 * 이번 주일 · 다음 주일의 오프닝 기도 · 헌금 기도를 보여 주고
 * 간단 수정 폼(전주 복사 버튼 포함)으로 바로 고칠 수 있어요.
 */
export function SundayDutyBoard({
  thisSunday,
  nextSunday,
  initialDuties,
  available,
}: {
  thisSunday: string;
  nextSunday: string;
  initialDuties: Record<string, SundayDuty>;
  available: boolean;
}) {
  const [duties, setDuties] = useState<Record<string, SundayDuty>>(initialDuties);
  const [editingWeek, setEditingWeek] = useState<string | null>(null);
  const [form, setForm] = useState<DutyForm>(toForm(null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const weeks = [
    { key: thisSunday, label: "이번 주일" },
    { key: nextSunday, label: "다음 주일" },
  ];

  function startEdit(weekDate: string) {
    setEditingWeek(weekDate);
    setForm(toForm(duties[weekDate]));
    setError(null);
    setNotice(null);
    setCopyNotice(null);
  }

  function cancelEdit() {
    setEditingWeek(null);
    setError(null);
    setCopyNotice(null);
  }

  function copyFromPreviousWeek(weekDate: string) {
    const prev = addDays(weekDate, -7);
    const prevDuty = duties[prev];
    const hasPrev = Boolean(
      prevDuty &&
        [prevDuty.openingPrayer, prevDuty.offeringPrayer].some((v) => !isBlank(v))
    );
    if (!hasPrev) {
      setCopyNotice(`${formatMonthDay(prev)} 전주 기록이 없어요. 직접 입력해 주세요.`);
      return;
    }
    setForm(toForm(prevDuty));
    setCopyNotice(`${formatMonthDay(prev)} 전주 담당을 불러왔어요. 고친 뒤 저장해 주세요.`);
    setError(null);
  }

  async function handleSave(weekDate: string) {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await saveSundayDuty(weekDate, form);
    setSaving(false);
    if (!result.ok || !result.duty) {
      setError(result.error ?? "저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
      return;
    }
    setDuties((prev) => ({ ...prev, [weekDate]: result.duty as SundayDuty }));
    setEditingWeek(null);
    setNotice(`${formatMonthDay(weekDate)} 주일 담당을 저장했어요.`);
    setCopyNotice(null);
  }

  if (!available) {
    return (
      <div className="mb-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-[13px] leading-relaxed text-gray-600">
        주일 담당판이 아직 준비되지 않았어요. Supabase SQL Editor에서{" "}
        <code className="rounded bg-white px-1 py-0.5 text-[13px]">sunday_duties</code> 테이블을 만들면
        이곳에 이번 주일·다음 주일의 오프닝 기도 · 헌금 기도가 표시돼요.
      </div>
    );
  }

  return (
    <section className="mb-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-gray-900">주일 담당판</h2>
        <span className="text-[13px] text-gray-500">오프닝 기도 · 헌금 기도</span>
      </div>

      {weeks.map(({ key, label }) => {
        const duty = duties[key];
        const isEditing = editingWeek === key;
        const unassignedCount = [
          isBlank(duty?.openingPrayer),
          isBlank(duty?.offeringPrayer),
        ].filter(Boolean).length;

        return (
          <div
            key={key}
            className={`rounded-2xl border p-4 ${
              label === "이번 주일"
                ? "border-butter-200 bg-butter-100"
                : "border-gray-200 bg-white"
            }`}
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${
                    label === "이번 주일"
                      ? "bg-white/80 text-honey-700 ring-1 ring-honey-300"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {label}
                </span>
                <span className="text-[15px] font-bold text-gray-900">{formatMonthDay(key)}</span>
                {unassignedCount > 0 && (
                  <span className="rounded-full bg-white/70 px-2 py-0.5 text-[13px] font-semibold text-gray-600 ring-1 ring-gray-200">
                    미배정 {unassignedCount}개
                  </span>
                )}
              </div>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => startEdit(key)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[13px] font-semibold text-gray-700 shadow-sm transition-colors hover:border-gray-400 hover:bg-gray-50 active:scale-[0.97]"
                >
                  수정
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="mt-2 space-y-2">
                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-gray-500">
                    오프닝 기도
                  </label>
                  <input
                    type="text"
                    value={form.openingPrayer}
                    onChange={(e) => setForm((f) => ({ ...f, openingPrayer: e.target.value }))}
                    placeholder="예: 김아현 선생님 / 이서준 어린이"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-gray-500">
                    헌금 기도
                  </label>
                  <input
                    type="text"
                    value={form.offeringPrayer}
                    onChange={(e) => setForm((f) => ({ ...f, offeringPrayer: e.target.value }))}
                    placeholder="예: 조영은 선생님"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
                  />
                </div>

                {copyNotice && (
                  <p className="text-[13px] font-medium text-gray-600">{copyNotice}</p>
                )}
                {error && <p className="text-[13px] font-medium text-rose-600">{error}</p>}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyFromPreviousWeek(key)}
                    className="rounded-lg bg-white/70 px-3.5 py-2.5 text-[14px] font-semibold text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100"
                  >
                    전주 복사
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(key)}
                    disabled={saving}
                    className="flex-1 rounded-lg bg-gray-900 py-2.5 text-[14px] font-semibold text-white disabled:opacity-60"
                  >
                    {saving ? "저장 중…" : "저장"}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded-lg bg-white/70 px-3.5 py-2.5 text-[14px] font-semibold text-gray-600 ring-1 ring-gray-200"
                  >
                    취소
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <DutyRow label="오프닝 기도">
                  {isBlank(duty?.openingPrayer) ? <UnassignedBadge /> : duty?.openingPrayer}
                </DutyRow>
                <DutyRow label="헌금 기도">
                  {isBlank(duty?.offeringPrayer) ? <UnassignedBadge /> : duty?.offeringPrayer}
                </DutyRow>
              </div>
            )}
          </div>
        );
      })}

      {notice && <p className="text-center text-[14px] font-semibold text-emerald-600">{notice}</p>}
    </section>
  );
}
