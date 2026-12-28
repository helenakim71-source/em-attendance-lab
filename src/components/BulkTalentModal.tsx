"use client";

import { useMemo, useState } from "react";
import { addTalentLogsBulk } from "@/app/actions";
import { QUICK_TALENT_AMOUNTS, TALENT_REASON_CHIPS, formatSignedAmount } from "@/lib/attendance";
import { groupShortLabel } from "@/lib/groups";
import { Spinner } from "@/components/Spinner";
import type { TalentLog } from "@/lib/types";

export interface BulkTalentStudent {
  id: string;
  name: string;
}

export interface BulkTalentGroup {
  groupId: string;
  students: BulkTalentStudent[];
}

/**
 * 여러 명에게 달란트 한 번에 적립.
 * - 날짜(기본 오늘) · 사유 칩 · 달란트 수(기본 +1) · 반 탭(A~E 정규반) 학생 이름 칩 다중 선택
 * - 같은 날짜 + 같은 사유로 이미 적립된 학생은 회색 비활성화 + "이미 +N" 배지로 중복 자동 차단
 * - 저장은 일괄 insert 1회 (서버에서 중복 한 번 더 차단)
 */
export function BulkTalentModal({
  groups,
  logs,
  today,
  initialGroupId,
  onClose,
  onAdded,
}: {
  groups: BulkTalentGroup[];
  logs: TalentLog[];
  today: string;
  initialGroupId: string;
  onClose: () => void;
  onAdded: (logs: TalentLog[], skippedCount: number) => void;
}) {
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("1");
  const [activeGroup, setActiveGroup] = useState(() =>
    groups.some((g) => g.groupId === initialGroupId) ? initialGroupId : groups[0]?.groupId ?? "A"
  );
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 학생이 어느 반인지 (저장 시 groupId 함께 보내기 위함)
  const groupIdByStudent = useMemo(() => {
    const map: Record<string, string> = {};
    groups.forEach((g) => g.students.forEach((s) => (map[s.id] = g.groupId)));
    return map;
  }, [groups]);

  // 같은 날짜 + 같은 사유로 이미 적립된 학생 → 기존 적립 합계
  const blockedByStudent = useMemo(() => {
    const map: Record<string, number> = {};
    const targetReason = reason.trim();
    for (const log of logs) {
      if (log.logDate !== date) continue;
      if ((log.reason ?? "").trim() !== targetReason) continue;
      map[log.studentId] = (map[log.studentId] ?? 0) + log.amount;
    }
    return map;
  }, [logs, date, reason]);

  const currentGroup = groups.find((g) => g.groupId === activeGroup) ?? groups[0] ?? null;
  const validSelectedIds = useMemo(
    () => Array.from(selected).filter((id) => !(id in blockedByStudent)),
    [selected, blockedByStudent]
  );

  function handleDateChange(value: string) {
    setDate(value);
    setSelected(new Set());
    setError(null);
  }

  function handleReasonChange(value: string) {
    setReason(value);
    setSelected(new Set());
    setError(null);
  }

  function toggleStudent(id: string) {
    if (id in blockedByStudent) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setError(null);
  }

  async function handleSave() {
    if (saving) return;
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || Math.trunc(value) === 0) {
      setError("달란트 개수를 넣어 주세요. (예: 1, 2, -1)");
      return;
    }
    if (!date) {
      setError("날짜를 골라 주세요.");
      return;
    }
    if (validSelectedIds.length === 0) {
      setError("학생을 선택해 주세요.");
      return;
    }
    setSaving(true);
    setError(null);
    const entries = validSelectedIds.map((id) => ({ studentId: id, groupId: groupIdByStudent[id] ?? "" }));
    const result = await addTalentLogsBulk(entries, date, value, reason);
    setSaving(false);
    if (!result.ok || !result.logs) {
      setError(result.error ?? "저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
      return;
    }
    onAdded(result.logs, result.skippedCount ?? 0);
  }

  const parsedAmount = Math.trunc(Number(amount));
  const amountLabel = Number.isFinite(parsedAmount) && parsedAmount !== 0
    ? formatSignedAmount(parsedAmount)
    : amount;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-gray-900/40"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="여러 명에게 달란트 주기"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white px-4 pb-8 pt-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="text-[20px] font-bold leading-snug text-gray-900">여러 명에게 달란트 주기</p>
            <p className="mt-1 text-[13px] text-gray-500">
              반 탭에서 학생을 골라 한 번에 적립 · 같은 날짜·사유는 자동으로 막아요
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-600 shadow-sm transition-colors hover:bg-gray-100 active:scale-[0.96]"
            aria-label="닫기"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 날짜 */}
        <div className="mb-3">
          <p className="mb-1.5 text-[13px] font-semibold text-gray-600">날짜</p>
          <input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-3 py-3 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
          />
        </div>

        {/* 달란트 수 */}
        <div className="mb-3">
          <p className="mb-1.5 text-[13px] font-semibold text-gray-600">
            달란트 수 <span className="font-normal text-gray-500">(부여 + / 사용 −)</span>
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {QUICK_TALENT_AMOUNTS.map((v) => {
              const active = amount.trim() === String(v);
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setAmount(String(v));
                    setError(null);
                  }}
                  className={`rounded-xl py-3 text-[15px] font-bold transition-colors ${
                    active
                      ? v < 0
                        ? "bg-rose-100 text-rose-700 ring-1 ring-rose-200"
                        : "bg-honey-100 text-honey-700 ring-1 ring-honey-300"
                      : v < 0
                        ? "bg-white text-rose-600 ring-1 ring-gray-200 hover:bg-rose-50"
                        : "bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {v > 0 ? `+${v}` : v}
                </button>
              );
            })}
          </div>
          <input
            type="number"
            inputMode="numeric"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError(null);
            }}
            placeholder="개수 직접 입력 (예: 2, -1)"
            className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-3 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
          />
        </div>

        {/* 사유 */}
        <div className="mb-3">
          <p className="mb-1.5 text-[13px] font-semibold text-gray-600">사유</p>
          <div className="flex flex-wrap gap-1.5">
            {TALENT_REASON_CHIPS.map((chip) => {
              const active = reason === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleReasonChange(active ? "" : chip)}
                  className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                    active ? "bg-honey-100 text-honey-700 ring-1 ring-honey-300" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={reason}
            onChange={(e) => handleReasonChange(e.target.value)}
            placeholder="사유 직접 입력 (선택)"
            className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-3 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
          />
        </div>

        {/* 반 탭 */}
        <div className="mb-2">
          <p className="mb-1.5 text-[13px] font-semibold text-gray-600">반 선택</p>
          <div className="flex flex-wrap gap-1.5">
            {groups.map((g) => {
              const active = g.groupId === activeGroup;
              return (
                <button
                  key={g.groupId}
                  type="button"
                  onClick={() => setActiveGroup(g.groupId)}
                  className={`rounded-lg px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                    active
                      ? "bg-honey-100 text-honey-700 ring-1 ring-honey-300"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {groupShortLabel(g.groupId)}
                  <span className={`ml-1 text-[13px] font-normal ${active ? "text-honey-600" : "text-gray-500"}`}>
                    {g.students.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 학생 이름 칩 그리드 */}
        <div className="mb-3 rounded-xl border border-gray-200 bg-gray-50 p-2.5">
          {currentGroup && currentGroup.students.length > 0 ? (
            <div className="grid grid-cols-3 gap-1.5">
              {currentGroup.students.map((s) => {
                const blockedAmount = blockedByStudent[s.id];
                const blocked = blockedAmount !== undefined;
                const isSelected = selected.has(s.id) && !blocked;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={blocked}
                    onClick={() => toggleStudent(s.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl px-1.5 py-2 text-[14px] font-semibold ring-1 transition-colors ${
                      blocked
                        ? "cursor-not-allowed bg-gray-100 text-gray-500 ring-gray-200"
                        : isSelected
                          ? "bg-honey-100 text-honey-700 ring-honey-300"
                          : "bg-white text-gray-700 ring-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    <span className="max-w-full truncate">{s.name}</span>
                    {blocked && (
                      <span className="mt-0.5 rounded-full bg-white px-1.5 py-0.5 text-[13px] font-bold text-gray-500 ring-1 ring-gray-200">
                        이미 {formatSignedAmount(blockedAmount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-4 text-center text-[14px] text-gray-500">이 반에는 학생이 없어요.</p>
          )}
          <p className="mt-2 text-[13px] text-gray-500">
            회색 학생은 같은 날짜({date || "날짜 선택"}) · 같은 사유({reason.trim() || "사유 없음"})로 이미 적립돼 있어요.
          </p>
        </div>

        {error && <p className="mb-2 text-[13px] font-semibold text-rose-600">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || validSelectedIds.length === 0}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gray-900 py-4 text-[16px] font-bold text-white transition-colors hover:bg-gray-800 active:scale-[0.99] disabled:opacity-50"
          >
            {saving && <Spinner />}
            {saving
              ? "저장 중…"
              : validSelectedIds.length > 0
                ? `${validSelectedIds.length}명에게 ${amountLabel} 적립`
                : "학생 선택"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl bg-gray-100 px-5 py-4 text-[15px] font-semibold text-gray-600"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
