"use client";

import { useState } from "react";
import { addTalentLog, deleteTalentLog } from "@/app/actions";
import { formatMonthDay } from "@/lib/dates";
import { formatStudentDisplayName } from "@/lib/display-name";
import { gradeLabel } from "@/lib/grades";
import { isVisitorGroup } from "@/lib/groups";
import { getVisitBadge, isExcludedFromAverage } from "@/lib/visitors";
import { NewFriendChecklist } from "@/components/NewFriendChecklist";
import {
  QUICK_TALENT_AMOUNTS,
  TALENT_REASON_CHIPS,
  filterTalentLogsByYear,
  formatRateWithCount,
  formatSignedAmount,
  rateTextColor,
  sumTalentLogs,
  type StudentStat,
} from "@/lib/attendance";
import type { Student, TalentLog } from "@/lib/types";

export function StudentDetailSheet({
  student,
  stat,
  logs,
  year,
  today,
  groupId,
  talentAvailable,
  onClose,
  onLogAdded,
  onLogDeleted,
  onBandInvitedChange,
}: {
  student: Student;
  stat: StudentStat;
  logs: TalentLog[];
  year: number;
  today: string;
  groupId: string;
  talentAvailable: boolean;
  onClose: () => void;
  onLogAdded: (log: TalentLog) => void;
  onLogDeleted: (id: string) => void;
  onBandInvitedChange?: (next: string | null) => void;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 출석 달란트(presentCount)는 year년 출석만 세므로 추가 달란트도 year년 로그만 합산해요.
  const yearLogs = filterTalentLogsByYear(logs, year);
  const pastLogs = logs.filter((log) => !log.logDate.startsWith(`${year}-`));
  const attendanceTalent = stat.presentCount;
  const extraTalent = sumTalentLogs(yearLogs);
  const pastExtraTalent = sumTalentLogs(pastLogs);
  const totalTalent = attendanceTalent + extraTalent;
  const dateYear = date.slice(0, 4);
  const dateOutOfYear = /^\d{4}$/.test(dateYear) && dateYear !== String(year);
  const displayName = formatStudentDisplayName(student.name);
  const visitBadge = getVisitBadge(student.visitType, student.visitEndDate, today);

  async function handleSave() {
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || Math.trunc(value) === 0) {
      setError("달란트 개수를 넣어 주세요. (예: +3, -1)");
      return;
    }
    if (!date) {
      setError("날짜를 골라 주세요.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await addTalentLog(student.id, groupId, date, value, reason);
    setSaving(false);
    if (!result.ok || !result.log) {
      setError(result.error ?? "저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
      return;
    }
    onLogAdded(result.log);
    setAmount("");
    setReason("");
  }

  function renderLogRow(log: TalentLog) {
    return (
      <li key={log.id} className="flex items-center gap-2 px-3 py-2">
        <span className="w-16 shrink-0 text-[11px] text-stone-400">
          {log.logDate}
        </span>
        <span
          className={`w-9 shrink-0 text-right text-sm font-bold ${
            log.amount < 0 ? "text-rose-500" : "text-emerald-600"
          }`}
        >
          {formatSignedAmount(log.amount)}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-stone-600">
          {log.reason || "사유 없음"}
        </span>
        <button
          type="button"
          onClick={() => handleDelete(log)}
          disabled={deletingId === log.id}
          className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
        >
          {deletingId === log.id ? "삭제 중…" : "삭제"}
        </button>
      </li>
    );
  }

  async function handleDelete(log: TalentLog) {
    if (
      !confirm(
        `${formatMonthDay(log.logDate, year)} · ${formatSignedAmount(log.amount)} 달란트 기록을 삭제할까요?`
      )
    ) {
      return;
    }
    setDeletingId(log.id);
    setError(null);
    const result = await deleteTalentLog(log.id, groupId);
    setDeletingId(null);
    if (!result.ok) {
      setError(result.error ?? "삭제하지 못했어요. 잠시 뒤 다시 해 주세요.");
      return;
    }
    onLogDeleted(log.id);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-stone-900/40"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${displayName} 출석·달란트`}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white px-4 pb-8 pt-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-lg font-bold text-stone-900">{displayName}</p>
              {visitBadge && (
                <span
                  className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${visitBadge.className}`}
                >
                  {visitBadge.label}
                </span>
              )}
            </div>
            {student.note && (
              <p className="mt-0.5 break-words text-xs text-stone-600">
                <span className="text-stone-400">메모</span> {student.note}
              </p>
            )}
            <p className="mt-0.5 text-xs text-stone-500">
              {[student.grade ? gradeLabel(student.grade) : null, student.firstVisitDate ? `첫 방문 ${student.firstVisitDate}` : null]
                .filter(Boolean)
                .join(" · ") || "학년 미기재"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200"
            aria-label="닫기"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 새친구 체크리스트 — G(방문)·N(신규) 반 학생만: 연락처 · 밴드 초대 딱 2개 */}
        {isVisitorGroup(groupId) && (
          <div className="mb-3 rounded-xl bg-sky-50/70 p-3 ring-1 ring-sky-100">
            <p className="mb-2 text-xs font-semibold text-sky-800">새친구 체크리스트</p>
            <NewFriendChecklist
              variant="sheet"
              studentId={student.id}
              groupId={groupId}
              contactInfo={student.contactInfo}
              bandInvitedAt={student.bandInvitedAt}
              today={today}
              onChange={onBandInvitedChange}
            />
          </div>
        )}

        {/* 요약 3칸 */}
        <div className="mb-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-emerald-50 p-3 text-center ring-1 ring-emerald-100">
            <p className="text-[11px] font-medium text-emerald-700">출석</p>
            <p className="mt-0.5 text-lg font-bold text-emerald-700">
              +{attendanceTalent}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3 text-center ring-1 ring-amber-100">
            <p className="text-[11px] font-medium text-amber-700">추가</p>
            <p
              className={`mt-0.5 text-lg font-bold ${
                extraTalent < 0 ? "text-rose-500" : "text-amber-700"
              }`}
            >
              {formatSignedAmount(extraTalent)}
            </p>
          </div>
          <div className="rounded-xl bg-stone-900 p-3 text-center">
            <p className="text-[11px] font-medium text-stone-300">총 달란트</p>
            <p className="mt-0.5 text-lg font-bold text-white">⭐ {totalTalent}</p>
          </div>
        </div>

        {/* 올해 출석 현황 */}
        <div className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200/60">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-stone-600">{year}년 출석 현황</p>
            <p className={`text-sm font-bold ${rateTextColor(stat.percentage)}`}>
              {formatRateWithCount(stat.percentage, stat.presentCount, stat.eligibleWeeks)}
            </p>
          </div>
          <p className="mt-1 text-[11px] text-stone-500">
            출석 {stat.presentCount} · 결석 {stat.absentCount} · 기록 없음 {stat.noRecordCount}
          </p>
          {student.firstVisitDate ? (
            <p className="mt-0.5 text-[11px] text-amber-700">
              첫 방문 {student.firstVisitDate} 이후 {stat.eligibleWeeks}주로 계산
              {stat.excludedWeeks > 0 ? ` (그 전 ${stat.excludedWeeks}주는 제외)` : ""}
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-stone-400">
              {year}년 기록된 {stat.eligibleWeeks}주 전체 기준
            </p>
          )}
          {student.visitType === "short_term" && (
            <p className="mt-0.5 text-[11px] text-amber-700">
              방문 종료 예정일 {student.visitEndDate ?? "미정"}
              {visitBadge?.kind === "ended" ? " · 기간 종료" : ""}
            </p>
          )}
          {isExcludedFromAverage(student.visitType) && (
            <p className="mt-0.5 text-[11px] text-orange-700">
              {student.visitType === "one_time" ? "1회 체험" : "단기 방문"} 학생은 평균 출석률(전체·학년별·담임별)에서 빠져요.
            </p>
          )}

          {stat.history.length === 0 ? (
            <p className="mt-2 text-[11px] text-stone-400">해당 기간에 기록된 주일이 없어요.</p>
          ) : (
            <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {stat.history.map((h) => (
                <div
                  key={h.date}
                  className={`rounded-lg px-1 py-1 text-center text-[10px] font-medium ${
                    h.status === "present"
                      ? "bg-emerald-100 text-emerald-700"
                      : h.status === "absent"
                        ? "bg-rose-100 text-rose-600"
                        : "bg-white text-stone-400 ring-1 ring-stone-200"
                  }`}
                >
                  <div>{formatMonthDay(h.date, year)}</div>
                  <div className="text-xs font-bold">
                    {h.status === "present" ? "O" : h.status === "absent" ? "X" : "-"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 달란트 주기 */}
        {talentAvailable ? (
          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-stone-600">
                달란트 주기 <span className="font-normal text-stone-400">(부여 + / 사용 −)</span>
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {QUICK_TALENT_AMOUNTS.map((v) => {
                  const selected = amount.trim() === String(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setAmount(String(v));
                        setError(null);
                      }}
                      className={`rounded-lg py-2.5 text-sm font-bold transition-colors ${
                        selected
                          ? v < 0
                            ? "bg-rose-500 text-white"
                            : "bg-amber-500 text-white"
                          : v < 0
                            ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                            : "bg-amber-50 text-amber-700 hover:bg-amber-100"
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
                placeholder="개수 직접 입력 (예: 10, -2)"
                className="mt-1.5 w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-stone-600">사유</p>
              <div className="flex flex-wrap gap-1.5">
                {TALENT_REASON_CHIPS.map((chip) => {
                  const active = reason === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setReason(active ? "" : chip)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-stone-900 text-white"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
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
                onChange={(e) => setReason(e.target.value)}
                placeholder="사유 직접 입력 (선택)"
                className="mt-1.5 w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-stone-600">날짜</p>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100"
              />
              {dateOutOfYear && (
                <p className="mt-1 text-[11px] font-medium text-amber-700">
                  선택한 날짜는 {dateYear}년이에요. {year}년 합계에는 들어가지 않고 이전 연도 내역에 쌓여요.
                </p>
              )}
            </div>

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="w-full rounded-xl bg-amber-600 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 active:scale-[0.99] disabled:opacity-60"
            >
              {saving ? "저장 중…" : "저장"}
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을
            만들면 여기에서 바로 달란트를 줄 수 있어요.
          </div>
        )}

        {error && !talentAvailable && (
          <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
        )}

        {/* 추가 달란트 내역 (해당 연도) */}
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-semibold text-stone-600">
            추가 달란트 내역 · {year}년 ({yearLogs.length})
          </p>
          {yearLogs.length === 0 ? (
            <p className="rounded-xl bg-stone-50 px-3 py-4 text-center text-xs text-stone-400">
              {year}년에는 추가 달란트 기록이 없어요.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100 rounded-xl bg-white ring-1 ring-stone-200/60">
              {yearLogs.map(renderLogRow)}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-stone-400">
            {year}년 총 달란트 = 출석 {attendanceTalent} + 추가 {formatSignedAmount(extraTalent)} ={" "}
            {totalTalent}
          </p>

          {pastLogs.length > 0 && (
            <details className="mt-3 rounded-xl bg-stone-50 ring-1 ring-stone-200/60">
              <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-stone-500">
                이전 연도 내역 ({pastLogs.length}건 · 합계 {formatSignedAmount(pastExtraTalent)})
              </summary>
              <ul className="divide-y divide-stone-100 rounded-b-xl bg-white">
                {pastLogs.map(renderLogRow)}
              </ul>
              <p className="px-3 py-2 text-[11px] text-stone-400">
                이전 연도 기록은 {year}년 달란트 잔액에 포함되지 않아요.
              </p>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
