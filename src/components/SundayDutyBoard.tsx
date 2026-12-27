"use client";

import { useState } from "react";
import { saveSundayDuty } from "@/app/actions";
import { addDays, formatMonthDay } from "@/lib/dates";
import type { SundayDuty } from "@/lib/types";

type DutyForm = {
  openingPrayer: string;
  offeringPrayer: string;
  praiseLead: string;
  praiseSong: string;
  activityLead: string;
  note: string;
};

function toForm(duty?: SundayDuty | null): DutyForm {
  return {
    openingPrayer: duty?.openingPrayer ?? "",
    offeringPrayer: duty?.offeringPrayer ?? "",
    praiseLead: duty?.praiseLead ?? "",
    praiseSong: duty?.praiseSong ?? "",
    activityLead: duty?.activityLead ?? "",
    note: duty?.note ?? "",
  };
}

function isBlank(value: string | null | undefined): boolean {
  return !(value ?? "").trim();
}

function UnassignedBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300">
      미배정
    </span>
  );
}

function DutyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-stone-100 py-2 last:border-b-0">
      <span className="w-20 shrink-0 text-[11px] font-semibold text-stone-500">{label}</span>
      <span className="min-w-0 flex-1 text-right text-xs text-stone-800">{children}</span>
    </div>
  );
}

/**
 * 주일 기도·찬양·액티비티 담당판 (/notice 상단 카드).
 * 이번 주일 · 다음 주일의 오프닝 기도 · 헌금 기도 · 경건회 찬양 · 액티비티를 보여 주고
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
        [prevDuty.openingPrayer, prevDuty.offeringPrayer, prevDuty.praiseLead, prevDuty.praiseSong, prevDuty.activityLead, prevDuty.note].some(
          (v) => !isBlank(v)
        )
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
      <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">
        주일 기도·찬양 담당판이 아직 준비되지 않았어요. Supabase SQL Editor에서{" "}
        <code className="rounded bg-white px-1 py-0.5 text-[11px]">sunday_duties</code> 테이블을 만들면
        이곳에 이번 주일·다음 주일의 오프닝 기도 · 헌금 기도 · 경건회 찬양 · 액티비티가 표시돼요.
      </div>
    );
  }

  return (
    <section className="mb-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-stone-700">주일 담당판</h2>
        <span className="text-[10px] text-stone-400">오프닝 기도 · 헌금 기도 · 경건회 찬양 · 액티비티</span>
      </div>

      {weeks.map(({ key, label }) => {
        const duty = duties[key];
        const isEditing = editingWeek === key;
        const praiseEmpty = isBlank(duty?.praiseLead) && isBlank(duty?.praiseSong);
        const unassignedCount = [
          isBlank(duty?.openingPrayer),
          isBlank(duty?.offeringPrayer),
          praiseEmpty,
          isBlank(duty?.activityLead),
        ].filter(Boolean).length;

        return (
          <div
            key={key}
            className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/60"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    label === "이번 주일"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {label}
                </span>
                <span className="text-sm font-bold text-stone-800">{formatMonthDay(key)}</span>
                {unassignedCount > 0 && (
                  <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 ring-1 ring-rose-200">
                    미배정 {unassignedCount}개
                  </span>
                )}
              </div>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => startEdit(key)}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800"
                >
                  수정
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="mt-2 space-y-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-500">
                    오프닝 기도
                  </label>
                  <input
                    type="text"
                    value={form.openingPrayer}
                    onChange={(e) => setForm((f) => ({ ...f, openingPrayer: e.target.value }))}
                    placeholder="예: 김아현 선생님 / 이서준 어린이"
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-500">
                    헌금 기도
                  </label>
                  <input
                    type="text"
                    value={form.offeringPrayer}
                    onChange={(e) => setForm((f) => ({ ...f, offeringPrayer: e.target.value }))}
                    placeholder="예: 조영은 선생님"
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-500">
                    경건회 찬양
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={form.praiseLead}
                      onChange={(e) => setForm((f) => ({ ...f, praiseLead: e.target.value }))}
                      placeholder="인도 (예: 김지은 선생님)"
                      className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                    />
                    <input
                      type="text"
                      value={form.praiseSong}
                      onChange={(e) => setForm((f) => ({ ...f, praiseSong: e.target.value }))}
                      placeholder="찬양곡 (예: 주 은혜임을)"
                      className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-500">
                    액티비티
                  </label>
                  <input
                    type="text"
                    value={form.activityLead}
                    onChange={(e) => setForm((f) => ({ ...f, activityLead: e.target.value }))}
                    placeholder="예: 양수미 선생님 / From..To.. 게임"
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-500">
                    비고 (선택)
                  </label>
                  <input
                    type="text"
                    value={form.note}
                    onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                    placeholder="예: 영수쌤 이번 주일 결석 → 헌금 기도 목사님 대신"
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
                  />
                </div>

                {copyNotice && (
                  <p className="text-[11px] font-medium text-sky-700">{copyNotice}</p>
                )}
                {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyFromPreviousWeek(key)}
                    className="rounded-lg bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-200"
                  >
                    전주 복사
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(key)}
                    disabled={saving}
                    className="flex-1 rounded-lg bg-stone-900 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {saving ? "저장 중…" : "저장"}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded-lg bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600"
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
                <DutyRow label="경건회 찬양">
                  {praiseEmpty ? (
                    <UnassignedBadge />
                  ) : (
                    [
                      duty?.praiseLead?.trim() || null,
                      duty?.praiseSong?.trim() ? `찬양곡 ${duty?.praiseSong?.trim()}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  )}
                </DutyRow>
                <DutyRow label="액티비티">
                  {isBlank(duty?.activityLead) ? <UnassignedBadge /> : duty?.activityLead}
                </DutyRow>
                {!isBlank(duty?.note) && (
                  <DutyRow label="비고">
                    <span className="text-stone-500">{duty?.note}</span>
                  </DutyRow>
                )}
              </div>
            )}
          </div>
        );
      })}

      {notice && <p className="text-center text-[11px] font-medium text-emerald-600">{notice}</p>}
    </section>
  );
}
