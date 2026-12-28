"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addGroup,
  getMarketSettlementPreview,
  moveGraduatesToAlumni,
  removeGroup,
  settleMarketTalent,
  updateGroupName,
  updateGroupTeacher,
  upgradeAllGrades,
} from "@/app/actions";
import { getGroupStyle } from "@/lib/group-styles";
import type { GraduationMovePreview, MarketSettlementPreview } from "@/lib/manage-ops";
import type { Group } from "@/lib/types";

export function ManageGroupsForm({
  groups,
  graduationPreview,
  settlementPreview,
}: {
  groups: Group[];
  graduationPreview: GraduationMovePreview;
  settlementPreview: MarketSettlementPreview;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [newTeacher, setNewTeacher] = useState("");
  const [nameEdits, setNameEdits] = useState<Record<string, string>>({});
  const [teacherEdits, setTeacherEdits] = useState<Record<string, string>>({});
  const [upgradeResult, setUpgradeResult] = useState<string | null>(null);
  // 2027학년도 진급이 이미 반영돼 있어 기본은 잠금. 정말 필요할 때만 체크해서 연다.
  const [upgradeUnlocked, setUpgradeUnlocked] = useState(false);

  // [7학년 이상 → 졸업반(H) 일괄 이동] 안전장치: 미리보기 명단 + 확인 체크 + 확인 창
  const [gradChecked, setGradChecked] = useState(false);
  const [gradBusy, setGradBusy] = useState(false);
  const [gradResult, setGradResult] = useState<string | null>(null);

  // [달란트 플리마켓 정산] 안전장치: 미리보기 팝업 + 확인 체크 + 확인 버튼
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleLoading, setSettleLoading] = useState(false);
  const [settlePreview, setSettlePreview] = useState<MarketSettlementPreview | null>(null);
  const [settleChecked, setSettleChecked] = useState(false);
  const [settleBusy, setSettleBusy] = useState(false);
  const [settleError, setSettleError] = useState<string | null>(null);
  const [settleResult, setSettleResult] = useState<string | null>(null);

  function handleUpgradeGrades() {
    if (!confirm(
      "모든 재학생의 학년을 한 단계씩 올릴까요?\n\n" +
      "K → 1학년 → 2학년 → …\n\n" +
      "되돌릴 수 없습니다. 계속할까요?"
    )) return;

    // 2차 확인
    if (!confirm(
      "마지막 확인: 재학생 전체의 학년이 바뀝니다.\n\n" +
      "진행하려면 확인을 눌러 주세요."
    )) return;

    startTransition(async () => {
      const result = await upgradeAllGrades();
      if (result.ok) {
        const skipped = result.skipped ?? [];
        let msg =
          (result.updatedCount ?? 0) > 0
            ? `✓ ${result.updatedCount}명의 학년을 올렸어요.`
            : "바뀐 학생이 없어요.";
        if (skipped.length > 0) {
          msg +=
            `\n${skipped.length}명 건너뜀(변경 안 함): ` +
            skipped.map((s) => `${s.name} (${s.grade})`).join(", ");
        }
        setUpgradeResult(msg);
        setUpgradeUnlocked(false);
        router.refresh();
      } else {
        setUpgradeResult(`오류: ${result.error}`);
      }
    });
  }

  async function handleMoveGraduates() {
    const count = graduationPreview.candidates.length;
    if (count === 0) return;
    if (!confirm(
      `졸업반(H) 이동 대상 ${count}명을 Alumni 반으로 옮길까요?\n\n` +
      "과거 출석·달란트 기록은 그대로 보존됩니다. 계속할까요?"
    )) return;

    setGradBusy(true);
    setGradResult(null);
    try {
      const result = await moveGraduatesToAlumni();
      if (result.ok && result.moved) {
        setGradResult(
          `✓ ${result.moved.length}명을 졸업반(H)으로 옮겼어요: ` +
          result.moved.map((m) => `${m.name}(${m.fromGroup}→H)`).join(", ")
        );
        setGradChecked(false);
        router.refresh();
      } else {
        setGradResult(`오류: ${result.error ?? "이동하지 못했어요."}`);
      }
    } finally {
      setGradBusy(false);
    }
  }

  async function handleOpenSettlement() {
    setSettleError(null);
    setSettleLoading(true);
    try {
      const preview = await getMarketSettlementPreview(settlementPreview.year);
      setSettlePreview(preview);
      setSettleChecked(false);
      setSettleOpen(true);
    } catch (e) {
      setSettlePreview(null);
      setSettleError(e instanceof Error ? e.message : "미리보기를 불러오지 못했어요.");
      setSettleOpen(true);
    } finally {
      setSettleLoading(false);
    }
  }

  async function handleSettle() {
    if (!settlePreview || settlePreview.targets.length === 0) return;
    setSettleBusy(true);
    setSettleError(null);
    try {
      const result = await settleMarketTalent(settlePreview.year);
      if (result.ok) {
        setSettleResult(
          `✓ ${result.count}명 정산 완료 · 총 -${result.totalTalent} 달란트 · ${result.logDate} "${result.reason}"`
        );
        setSettleOpen(false);
        setSettlePreview(null);
        router.refresh();
      } else {
        setSettleError(result.error ?? "정산하지 못했어요.");
      }
    } finally {
      setSettleBusy(false);
    }
  }

  function handleAdd() {
    if (!newId.trim() || !newName.trim()) return;
    startTransition(async () => {
      await addGroup(newId.trim(), newName.trim(), newTeacher.trim() || undefined);
      setNewId("");
      setNewName("");
      setNewTeacher("");
    });
  }

  function handleRemove(id: string) {
    if (!confirm(`"${id}" 반을 삭제할까요? 이 반의 학생과 출석 기록이 모두 지워져요.`)) return;
    startTransition(async () => {
      await removeGroup(id);
    });
  }

  function handleSaveGroup(id: string) {
    const name = nameEdits[id];
    const teacher = teacherEdits[id];
    startTransition(async () => {
      if (name !== undefined) await updateGroupName(id, name);
      if (teacher !== undefined) await updateGroupTeacher(id, teacher);
    });
  }

  const settleTargets = settlePreview?.targets ?? [];

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const style = getGroupStyle(group.id);
        return (
          <div
            key={group.id}
            className={`rounded-2xl border p-4 ${style.borderColor} ${style.bgColor}`}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl border bg-white/70 text-[17px] font-bold ${style.borderColor} ${style.color}`}
              >
                {group.badgeLabel}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(group.id)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 active:scale-[0.97]"
              >
                삭제
              </button>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                defaultValue={group.name}
                onChange={(e) => setNameEdits((prev) => ({ ...prev, [group.id]: e.target.value }))}
                placeholder="반 이름"
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  defaultValue={group.teacher ?? ""}
                  onChange={(e) => setTeacherEdits((prev) => ({ ...prev, [group.id]: e.target.value }))}
                  placeholder="담임 이름"
                  className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSaveGroup(group.id)}
                  disabled={isPending}
                  className="rounded-xl bg-gray-900 px-4 py-2.5 text-[14px] font-semibold text-white disabled:opacity-60"
                >
                  저장
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {/* 학년 일괄 진급 — 2027학년도 진급 반영 완료. 기본 잠금, 체크 후에만 버튼이 열린다. */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[16px] font-bold text-gray-900">학년 진급</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            2027학년도 진급 반영 완료
          </span>
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-gray-500">
          모든 재학생의 학년을 한 단계씩 올려요 (K→1학년, 1학년→2학년 …). 새 학년도가 시작될 때 한 번만 사용하세요.
        </p>
        {upgradeResult && (
          <p
            className={`mt-2 whitespace-pre-line text-[13px] font-medium ${
              upgradeResult.startsWith("✓") ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {upgradeResult}
          </p>
        )}

        <label className="mt-3 flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-[13px] text-gray-600">
          <input
            type="checkbox"
            checked={upgradeUnlocked}
            onChange={(e) => setUpgradeUnlocked(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-honey-600"
          />
          <span>다음 학년도(2028년 초) 진급을 준비할 때만 잠금 해제</span>
        </label>

        {upgradeUnlocked && (
          <div className="mt-2 space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
            <p className="text-[13px] leading-relaxed text-rose-700">
              정말 진행할 때만 누르세요. 재학생 전체 학년이 바뀌고 되돌릴 수 없어요. 확인 창이 두 번 뜹니다.
            </p>
            <button
              type="button"
              onClick={handleUpgradeGrades}
              disabled={isPending}
              className="w-full rounded-xl bg-rose-600 py-3 text-[15px] font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {isPending ? "진급 처리 중…" : "학년 진급 실행"}
            </button>
          </div>
        )}

        {/* 7학년 이상 → 졸업반(H) 일괄 이동 */}
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] font-bold text-gray-900">
              7학년 이상 → 졸업반(H) 일괄 이동
            </p>
            <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[13px] font-semibold text-gray-600 ring-1 ring-gray-200">
              대상 {graduationPreview.candidates.length}명
            </span>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-gray-500">
            정규 반 A~E 활성 학생 중 2027학년도 기준 7학년 이상을 졸업반(H, Alumni)으로 옮겨요.
            과거 출석·달란트 기록은 그대로 보존돼요. <b className="font-semibold text-gray-600">마지막 주일 다음 월요일에 실행하는 걸 권장해요.</b>
          </p>

          {graduationPreview.candidates.length === 0 ? (
            <p className="mt-2 rounded-lg bg-white px-3 py-2.5 text-center text-[13px] font-medium text-gray-500 ring-1 ring-gray-200">
              현재 졸업 이동 대상자 없음
            </p>
          ) : (
            <>
              <ul className="mt-2 divide-y divide-gray-100 rounded-lg bg-white ring-1 ring-gray-200">
                {graduationPreview.candidates.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-[14px]"
                  >
                    <span className="min-w-0 truncate font-semibold text-gray-900">{c.name}</span>
                    <span className="shrink-0 text-[13px] text-gray-500">
                      {c.groupLabel} · {c.gradeLabel}
                    </span>
                  </li>
                ))}
              </ul>
              <label className="mt-2 flex items-start gap-2 px-0.5 text-[13px] text-gray-600">
                <input
                  type="checkbox"
                  checked={gradChecked}
                  onChange={(e) => setGradChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-honey-600"
                />
                <span>
                  위 {graduationPreview.candidates.length}명을 졸업반(H)으로 이동합니다 (과거 기록 보존)
                </span>
              </label>
              <button
                type="button"
                onClick={handleMoveGraduates}
                disabled={!gradChecked || gradBusy}
                className="mt-2 w-full rounded-xl bg-rose-600 py-3 text-[15px] font-bold text-white transition-colors hover:bg-rose-700 active:scale-[0.99] disabled:opacity-40"
              >
                {gradBusy ? "이동 중…" : "졸업반(H)으로 이동"}
              </button>
            </>
          )}

          {gradResult && (
            <p
              className={`mt-2 whitespace-pre-line text-[13px] font-medium ${
                gradResult.startsWith("✓") ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {gradResult}
            </p>
          )}
        </div>
      </div>

      {/* 달란트 플리마켓 정산 — 잔액 > 0인 활성 학생 전액 사용(정산) 로그 일괄 insert */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[16px] font-bold text-gray-900">달란트 플리마켓 정산</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-honey-100 px-2.5 py-1 text-[13px] font-semibold text-honey-700 ring-1 ring-honey-300">
            {settlementPreview.year}년 잔액 기준
          </span>
        </div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-gray-500">
          정규반 A~E 활성 학생 중 잔여 달란트가 0보다 큰 학생에게{" "}
          <b className="font-semibold text-gray-600">
            &ldquo;{settlementPreview.reason}&rdquo;
          </b>{" "}
          로그를 넣어 잔액을 0으로 맞춰요. 출석·달란트 기록은 삭제하지 않고 그대로 보존돼요. G 방문·N 신규
          반은 정산 대상에서 빠지고, 정규반으로 등록되면 그때부터 자동 반영돼요.
        </p>
        <button
          type="button"
          onClick={handleOpenSettlement}
          disabled={settleLoading}
          className="mt-3 w-full rounded-xl border border-honey-300 bg-honey-100 py-3 text-[15px] font-bold text-honey-700 transition-colors hover:bg-honey-200 active:scale-[0.99] disabled:opacity-60"
        >
          {settleLoading ? "대상 확인 중…" : "정산 대상 미리보기"}
        </button>
        {settleResult && (
          <p className="mt-2 whitespace-pre-line text-[13px] font-medium text-emerald-600">
            {settleResult}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-dashed border-gray-300 p-4">
        <p className="mb-2.5 text-[16px] font-bold text-gray-900">+ 새 반 추가</p>
        <div className="space-y-2">
          <input
            type="text"
            value={newId}
            onChange={(e) => setNewId(e.target.value.toUpperCase())}
            placeholder="반 ID (예: F)"
            maxLength={10}
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="반 이름"
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
          />
          <input
            type="text"
            value={newTeacher}
            onChange={(e) => setNewTeacher(e.target.value)}
            placeholder="담임 (선택)"
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={isPending}
            className="w-full rounded-xl bg-gray-900 py-3 text-[15px] font-bold text-white disabled:opacity-60"
          >
            반 추가
          </button>
        </div>
      </div>

      {/* 달란트 플리마켓 정산 미리보기 팝업 (확인 체크 + 확인 버튼) */}
      {settleOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-gray-900/40"
          onClick={() => !settleBusy && setSettleOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="달란트 플리마켓 정산 미리보기"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white px-4 pb-8 pt-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[19px] font-bold leading-snug text-gray-900">
                  달란트 플리마켓 정산 미리보기
                </p>
                <p className="mt-0.5 text-[13px] text-gray-500">
                  {settlePreview ? `${settlePreview.year}년 잔액 기준 · 정산일 ${settlePreview.logDate} (KST)` : "대상 확인"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !settleBusy && setSettleOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-600 shadow-sm transition-colors hover:bg-gray-100 active:scale-[0.96]"
                aria-label="닫기"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {settleError && (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[13px] font-medium text-rose-700">
                {settleError}
              </p>
            )}

            {settlePreview && (
              <>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-butter-200 bg-butter-100 p-3 text-center">
                    <p className="text-[13px] font-semibold text-ink-soft">대상 인원</p>
                    <p className="mt-0.5 text-[22px] font-bold text-gray-900">
                      {settleTargets.length}
                      <span className="text-[13px] font-medium text-gray-500">명</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-butter-200 bg-butter-100 p-3 text-center">
                    <p className="text-[13px] font-semibold text-ink-soft">총 정산 달란트</p>
                    <p className="mt-0.5 text-[22px] font-bold text-gray-900">
                      {settlePreview.totalTalent}
                      <span className="text-[13px] font-medium text-gray-500">개</span>
                    </p>
                  </div>
                </div>

                {settleTargets.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-gray-50 px-3.5 py-4 text-center text-[14px] font-medium text-gray-500 ring-1 ring-gray-200">
                    정산할 학생이 없어요 — 정규반 A~E 학생의 잔액이 0이에요.
                    <span className="mt-1 block text-[13px] font-normal text-gray-400">
                      G 방문·N 신규 반은 정산 대상에서 제외돼요.
                    </span>
                  </p>
                ) : (
                  <>
                    <ul className="mt-3 max-h-[38vh] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200">
                      {settleTargets.map((t) => (
                        <li
                          key={t.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 text-[14px]"
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate font-semibold text-gray-900">{t.name}</span>
                            <span className="shrink-0 text-[13px] text-gray-500">
                              {t.groupLabel} · {t.gradeLabel}
                            </span>
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-[13px] font-bold text-honey-700">
                            ⭐ {t.balance} → 0
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[13px] leading-relaxed text-gray-500">
                      기록 사유: &ldquo;{settlePreview.reason}&rdquo; · 잔액은 마이너스(-)로 기록되고
                      기존 출석·달란트 이력은 그대로 남아요.
                    </p>
                    <label className="mt-3 flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-[13px] text-gray-600">
                      <input
                        type="checkbox"
                        checked={settleChecked}
                        onChange={(e) => setSettleChecked(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-honey-600"
                      />
                      <span>
                        대상 {settleTargets.length}명 · 총 {settlePreview.totalTalent}개를 확인했고,
                        전액 사용(정산)을 실행합니다.
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={handleSettle}
                      disabled={!settleChecked || settleBusy}
                      className="mt-2 w-full rounded-xl bg-rose-600 py-3.5 text-[15px] font-bold text-white transition-colors hover:bg-rose-700 active:scale-[0.99] disabled:opacity-40"
                    >
                      {settleBusy
                        ? "정산 중…"
                        : `${settleTargets.length}명 잔액 0으로 정산`}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
