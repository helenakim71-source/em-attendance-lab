"use client";

import { useState } from "react";
import { addTalentLog, deleteTalentLog } from "@/app/actions";
import { formatMonthDay } from "@/lib/dates";
import { formatStudentDisplayName } from "@/lib/display-name";
import { koreanGradeLabelForYear } from "@/lib/grades";
import { isVisitorGroup } from "@/lib/groups";
import { getVisitBadge, isExcludedFromAverage } from "@/lib/visitors";
import { NewFriendChecklist } from "@/components/NewFriendChecklist";
import { Spinner } from "@/components/Spinner";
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
  // G(방문)·N(신규) 반은 달란트 카운팅에서 제외 — 정규반(A~E)으로 등록하면 첫 방문일 이후 출석이 자동 반영돼요.
  const isVisitor = isVisitorGroup(groupId);
  const yearLogs = filterTalentLogsByYear(logs, year);
  const pastLogs = logs.filter((log) => !log.logDate.startsWith(`${year}-`));
  const attendanceTalent = isVisitor ? 0 : stat.presentCount;
  const extraTalent = isVisitor ? 0 : sumTalentLogs(yearLogs);
  const pastExtraTalent = sumTalentLogs(pastLogs);
  const totalTalent = attendanceTalent + extraTalent;
  const dateYear = date.slice(0, 4);
  const dateOutOfYear = /^\d{4}$/.test(dateYear) && dateYear !== String(year);
  const displayName = formatStudentDisplayName(student.name);
  const visitBadge = getVisitBadge(student.visitType, student.visitEndDate, today);
  // 표시용으로만 보고 있는 주일의 연도(year) 기준 학년으로 보정 (DB students.grade 원본은 그대로)
  const gradeText = student.grade
    ? koreanGradeLabelForYear(student.grade, year) || student.grade
    : "";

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
      <li key={log.id} className="flex items-center gap-2 px-3 py-2.5">
        <span className="w-[80px] shrink-0 text-[13px] text-gray-500">
          {log.logDate}
        </span>
        <span
          className={`w-10 shrink-0 text-right text-[15px] font-bold ${
            log.amount < 0 ? "text-rose-500" : "text-emerald-600"
          }`}
        >
          {formatSignedAmount(log.amount)}
        </span>
        <span className="min-w-0 flex-1 truncate text-[14px] text-gray-600">
          {log.reason || "사유 없음"}
        </span>
        <button
          type="button"
          onClick={() => handleDelete(log)}
          disabled={deletingId === log.id}
          className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 active:scale-[0.97] disabled:opacity-40"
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
    const result = await deleteTalentLog(log.id);
    setDeletingId(null);
    if (!result.ok) {
      setError(result.error ?? "삭제하지 못했어요. 잠시 뒤 다시 해 주세요.");
      return;
    }
    onLogDeleted(log.id);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-gray-900/40"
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
              <p className="truncate text-[20px] font-bold leading-snug text-gray-900">{displayName}</p>
              {visitBadge && (
                <span
                  className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold ring-1 ${visitBadge.className}`}
                >
                  {visitBadge.label}
                </span>
              )}
            </div>
            {student.note && (
              <p className="mt-1 break-words text-[13px] text-gray-600">
                <span className="text-gray-500">메모</span> {student.note}
              </p>
            )}
            {student.contactInfo && (
              <p className="mt-1 text-[13px] text-gray-600">
                <span className="text-gray-500">연락처</span>{" "}
                <a
                  href={`tel:${student.contactInfo.replace(/\D/g, "")}`}
                  className="font-medium text-gray-800 underline underline-offset-2"
                >
                  {student.contactInfo}
                </a>
              </p>
            )}
            <p className="mt-1 text-[14px] text-gray-500">
              {[gradeText || null, student.firstVisitDate ? `첫 방문 ${student.firstVisitDate}` : null]
                .filter(Boolean)
                .join(" · ") || "학년 미기재"}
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

        {/* 새친구 체크리스트 — G(방문)·N(신규) 반 학생만: 연락처 · 밴드 초대 딱 2개 */}
        {isVisitorGroup(groupId) && (
          <div className="mb-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <p className="mb-2 text-[13px] font-semibold text-gray-700">새친구 체크리스트</p>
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

        {/* 요약 3칸 — G/N 방문 학생은 달란트 대신 짧은 회색 안내 */}
        {isVisitor ? (
          <div className="mb-3 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-center text-[13px] font-medium text-gray-500">
            G·N 방문 학생은 달란트에 쌓지 않아요 · 정규반 등록 시 자동 반영
          </div>
        ) : (
          <div className="mb-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-gray-200 bg-white p-3.5 text-center">
              <p className="text-[13px] font-medium text-gray-500">출석</p>
              <p className="mt-0.5 text-[19px] font-bold text-gray-900">
                +{attendanceTalent}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3.5 text-center">
              <p className="text-[13px] font-medium text-gray-500">추가</p>
              <p
                className={`mt-0.5 text-[19px] font-bold ${
                  extraTalent < 0 ? "text-rose-500" : "text-gray-900"
                }`}
              >
                {formatSignedAmount(extraTalent)}
              </p>
            </div>
            <div className="rounded-xl border border-butter-200 bg-butter-100 p-3.5 text-center">
              <p className="text-[13px] font-semibold text-ink-soft">총 달란트</p>
              <p className="mt-0.5 text-[19px] font-bold text-honey-700">⭐ {totalTalent}</p>
            </div>
          </div>
        )}

        {/* 올해 출석 현황 */}
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-bold text-gray-700">{year}년 출석 현황</p>
            <p className={`text-[15px] font-bold ${rateTextColor(stat.percentage)}`}>
              {formatRateWithCount(stat.percentage, stat.presentCount, stat.eligibleWeeks)}
            </p>
          </div>
          <p className="mt-1 text-[13px] text-gray-500">
            출석 {stat.presentCount} · 결석 {stat.absentCount} · 기록 없음 {stat.noRecordCount}
          </p>
          {student.firstVisitDate ? (
            <p className="mt-0.5 text-[13px] text-gray-600">
              첫 방문 {student.firstVisitDate} 이후 {stat.eligibleWeeks}주로 계산
              {stat.excludedWeeks > 0 ? ` (그 전 ${stat.excludedWeeks}주는 제외)` : ""}
            </p>
          ) : (
            <p className="mt-0.5 text-[13px] text-gray-500">
              {year}년 기록된 {stat.eligibleWeeks}주 전체 기준
            </p>
          )}
          {student.visitType === "short_term" && (
            <p className="mt-0.5 text-[13px] text-gray-600">
              방문 종료 예정일 {student.visitEndDate ?? "미정"}
              {visitBadge?.kind === "ended" ? " · 기간 종료" : ""}
            </p>
          )}
          {isExcludedFromAverage(student.visitType) && (
            <p className="mt-0.5 text-[13px] text-gray-600">
              {student.visitType === "one_time" ? "1회 체험" : "단기 방문"} 학생은 평균 출석률에서 빠져요.
            </p>
          )}

          {stat.history.length === 0 ? (
            <p className="mt-2 text-[13px] text-gray-500">해당 기간에 기록된 주일이 없어요.</p>
          ) : (
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {stat.history.map((h) => (
                <div
                  key={h.date}
                  className={`rounded-lg px-1 py-1.5 text-center text-[13px] font-medium ${
                    h.status === "present"
                      ? "bg-emerald-50 text-emerald-700"
                      : h.status === "absent"
                        ? "bg-gray-100 text-gray-500"
                        : "bg-white text-gray-500 ring-1 ring-gray-200"
                  }`}
                >
                  <div>{formatMonthDay(h.date, year)}</div>
                  <div className="text-[13px] font-bold">
                    {h.status === "present" ? "O" : h.status === "absent" ? "X" : "-"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 달란트 주기 — G/N 방문 학생은 달란트 영역 대신 회색 안내만 */}
        {isVisitor ? (
          <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-center text-[13px] leading-relaxed text-gray-500">
            정규반(A~E)으로 등록하면 첫 방문일 이후 출석 기록이 자동으로 달란트에 반영돼요.
          </div>
        ) : talentAvailable ? (
          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-gray-600">
                달란트 주기 <span className="font-normal text-gray-500">(부여 + / 사용 −)</span>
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
                      className={`rounded-xl py-3 text-[15px] font-bold transition-colors ${
                        selected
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
                placeholder="개수 직접 입력 (예: 10, -2)"
                className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-3 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              />
            </div>

            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-gray-600">사유</p>
              <div className="flex flex-wrap gap-1.5">
                {TALENT_REASON_CHIPS.map((chip) => {
                  const active = reason === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setReason(active ? "" : chip)}
                      className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                        active
                          ? "bg-honey-100 text-honey-700 ring-1 ring-honey-300"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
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
                className="mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-3 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              />
            </div>

            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-gray-600">날짜</p>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-3 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              />
              {dateOutOfYear && (
                <p className="mt-1 text-[13px] font-medium text-gray-600">
                  선택한 날짜는 {dateYear}년이에요. {year}년 합계에는 들어가지 않고 이전 연도 내역에 쌓여요.
                </p>
              )}
            </div>

            {error && <p className="text-[13px] font-medium text-rose-600">{error}</p>}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gray-900 py-4 text-[16px] font-bold text-white transition-colors hover:bg-gray-800 active:scale-[0.99] disabled:opacity-60"
            >
              {saving && <Spinner />}
              {saving ? "저장 중…" : "달란트 저장"}
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-3 text-[13px] text-gray-600">
            달란트 기록장이 아직 준비되지 않았어요. Supabase에 talent_logs 테이블을
            만들면 여기에서 바로 달란트를 줄 수 있어요.
          </div>
        )}

        {error && !talentAvailable && !isVisitor && (
          <p className="mt-2 text-[13px] font-medium text-rose-600">{error}</p>
        )}

        {/* 추가 달란트 내역 (해당 연도) — G/N 방문 학생은 제외 */}
        {!isVisitor && (
        <div className="mt-4">
          <p className="mb-1.5 text-[13px] font-semibold text-gray-600">
            추가 달란트 내역 · {year}년 ({yearLogs.length})
          </p>
          {yearLogs.length === 0 ? (
            <p className="rounded-xl bg-gray-50 px-3 py-4 text-center text-[13px] text-gray-500">
              {year}년에는 추가 달란트 기록이 없어요.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-xl bg-white border border-gray-200">
              {yearLogs.map(renderLogRow)}
            </ul>
          )}
          <p className="mt-2 text-[13px] text-gray-500">
            {year}년 총 달란트 = 출석 {attendanceTalent} + 추가 {formatSignedAmount(extraTalent)} ={" "}
            {totalTalent}
          </p>

          {pastLogs.length > 0 && (
            <details className="mt-3 rounded-xl bg-gray-50 border border-gray-200">
              <summary className="cursor-pointer select-none px-3 py-2 text-[13px] font-semibold text-gray-500">
                이전 연도 내역 ({pastLogs.length}건 · 합계 {formatSignedAmount(pastExtraTalent)})
              </summary>
              <ul className="divide-y divide-gray-100 rounded-b-xl bg-white">
                {pastLogs.map(renderLogRow)}
              </ul>
              <p className="px-3 py-2 text-[13px] text-gray-500">
                이전 연도 기록은 {year}년 달란트 잔액에 포함되지 않아요.
              </p>
            </details>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
