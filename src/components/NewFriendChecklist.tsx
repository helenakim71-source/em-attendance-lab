"use client";

import { useState, useTransition } from "react";
import { updateStudentBandInvited } from "@/app/actions";
import { formatMonthDay } from "@/lib/dates";

/**
 * 새친구 체크리스트 — 딱 2개만 표시해요.
 * 1) 연락처: contact_info 입력 여부 자동 판정 (없으면 "연락처 없음" 배지)
 * 2) 밴드 초대: band_invited_at 날짜 토글 체크박스 1탭
 */
export function NewFriendChecklist({
  studentId,
  groupId,
  contactInfo,
  bandInvitedAt,
  today,
  onChange,
  variant = "card",
}: {
  studentId: string;
  groupId: string;
  contactInfo: string | null;
  bandInvitedAt: string | null;
  today: string;
  onChange?: (nextBandInvitedAt: string | null) => void;
  variant?: "card" | "sheet";
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // 부모(반 목록 상태)가 들고 있는 값을 그대로 따라가요 — 카드·상세 시트가 항상 같은 값을 보여요.
  const bandDate = bandInvitedAt;
  const hasContact = Boolean(contactInfo && contactInfo.trim());
  const invited = Boolean(bandDate);

  function toggleInvited() {
    if (isPending) return;
    const next = invited ? null : today;
    setError(null);
    startTransition(async () => {
      const result = await updateStudentBandInvited(studentId, groupId, next);
      if (!result.ok) {
        setError(result.error ?? "저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
        return;
      }
      onChange?.(result.bandInvitedAt ?? next);
    });
  }

  if (variant === "sheet") {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-gray-200">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-gray-500">연락처</p>
            {hasContact ? (
              <p className="truncate text-[15px] font-semibold text-gray-800">{contactInfo}</p>
            ) : (
              <span className="mt-0.5 inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[13px] font-semibold text-gray-600 ring-1 ring-gray-200">
                연락처 없음
              </span>
            )}
          </div>
          {hasContact ? (
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              입력됨
            </span>
          ) : (
            <span className="shrink-0 text-[13px] text-gray-500">수정에서 추가</span>
          )}
        </div>
        <button
          type="button"
          onClick={toggleInvited}
          disabled={isPending}
          aria-pressed={invited}
          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left ring-1 transition-colors disabled:opacity-60 ${
            invited
              ? "bg-emerald-50 ring-emerald-200 hover:bg-emerald-100"
              : "bg-white ring-gray-200 hover:bg-gray-50"
          }`}
        >
          <span className="flex items-center gap-2">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded border ${
                invited ? "border-emerald-500 bg-emerald-500 text-white" : "border-gray-300 bg-white"
              }`}
            >
              {invited && (
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
              )}
            </span>
            <span className="text-[15px] font-semibold text-gray-700">밴드 초대</span>
          </span>
          <span
            className={`text-[13px] font-semibold ${
            invited ? "text-emerald-700" : "text-gray-500"
          }`}
          >
            {isPending
              ? "저장 중…"
              : invited
                ? `완료 · ${formatMonthDay(bandDate as string)}`
                : "미초대 · 눌러서 체크"}
          </span>
        </button>
        {error && <p className="text-[13px] font-medium text-rose-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {hasContact ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
          연락처 ✓
        </span>
      ) : (
        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-[13px] font-semibold text-gray-600 ring-1 ring-gray-200">
          연락처 없음
        </span>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleInvited();
        }}
        disabled={isPending}
        aria-pressed={invited}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold ring-1 transition-colors disabled:opacity-60 ${
          invited
            ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
            : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50"
        }`}
      >
        <span
          className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm border ${
            invited ? "border-emerald-500 bg-emerald-500 text-white" : "border-gray-300 bg-white"
          }`}
        >
          {invited && (
            <svg className="h-2 w-2" fill="none" viewBox="0 0 24 24" strokeWidth={4} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          )}
        </span>
        {isPending
          ? "저장 중…"
          : invited
            ? `밴드 초대 ✓ ${formatMonthDay(bandDate as string)}`
            : "밴드 초대"}
      </button>
      {error && <span className="basis-full text-[13px] font-medium text-rose-600">{error}</span>}
    </div>
  );
}
