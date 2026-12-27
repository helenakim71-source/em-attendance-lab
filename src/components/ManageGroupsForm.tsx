"use client";

import { useState, useTransition } from "react";
import { addGroup, removeGroup, updateGroupName, updateGroupTeacher, upgradeAllGrades } from "@/app/actions";
import type { Group } from "@/lib/types";

export function ManageGroupsForm({ groups }: { groups: Group[] }) {
  const [isPending, startTransition] = useTransition();
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [newTeacher, setNewTeacher] = useState("");
  const [nameEdits, setNameEdits] = useState<Record<string, string>>({});
  const [teacherEdits, setTeacherEdits] = useState<Record<string, string>>({});
  const [upgradeResult, setUpgradeResult] = useState<string | null>(null);
  // 2027학년도 진급이 이미 반영돼 있어 기본은 잠금. 정말 필요할 때만 체크해서 연다.
  const [upgradeUnlocked, setUpgradeUnlocked] = useState(false);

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
      } else {
        setUpgradeResult(`오류: ${result.error}`);
      }
    });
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

  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <div key={group.id} className="rounded-xl border border-gray-200 bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-sm font-bold text-gray-900">
              {group.badgeLabel}
            </div>
            <button
              type="button"
              onClick={() => handleRemove(group.id)}
              className="rounded-lg px-2 py-1 text-xs font-medium text-gray-400 hover:bg-rose-50 hover:text-rose-600"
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
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                defaultValue={group.teacher ?? ""}
                onChange={(e) => setTeacherEdits((prev) => ({ ...prev, [group.id]: e.target.value }))}
                placeholder="담임 이름"
                className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSaveGroup(group.id)}
                disabled={isPending}
                className="rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* 학년 일괄 진급 — 2027학년도 진급 반영 완료. 기본 잠금, 체크 후에만 버튼이 열린다. */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-gray-900">학년 진급</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-50 px-2.5 py-1 text-[11px] font-semibold text-gray-700 ring-1 ring-gray-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            2027학년도 진급 반영 완료
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-gray-500">
          모든 재학생의 학년을 한 단계씩 올려요 (K→1학년, 1학년→2학년 …). 새 학년도가 시작될 때 한 번만 사용하세요.
        </p>
        {upgradeResult && (
          <p
            className={`mt-2 whitespace-pre-line text-xs font-medium ${
              upgradeResult.startsWith("✓") ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {upgradeResult}
          </p>
        )}

        <label className="mt-3 flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-gray-600">
          <input
            type="checkbox"
            checked={upgradeUnlocked}
            onChange={(e) => setUpgradeUnlocked(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-gray-900"
          />
          <span>다음 학년도(2028년 초) 진급을 준비할 때만 잠금 해제</span>
        </label>

        {upgradeUnlocked && (
          <div className="mt-2 space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
            <p className="text-[11px] leading-relaxed text-rose-700">
              정말 진행할 때만 누르세요. 재학생 전체 학년이 바뀌고 되돌릴 수 없어요. 확인 창이 두 번 뜹니다.
            </p>
            <button
              type="button"
              onClick={handleUpgradeGrades}
              disabled={isPending}
              className="w-full rounded-lg bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {isPending ? "진급 처리 중…" : "학년 진급 실행"}
            </button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-dashed border-gray-300 p-3">
        <p className="mb-2 text-sm font-semibold text-gray-900">+ 새 반 추가</p>
        <div className="space-y-2">
          <input
            type="text"
            value={newId}
            onChange={(e) => setNewId(e.target.value.toUpperCase())}
            placeholder="반 ID (예: F)"
            maxLength={10}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="반 이름"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
          />
          <input
            type="text"
            value={newTeacher}
            onChange={(e) => setNewTeacher(e.target.value)}
            placeholder="담임 (선택)"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={isPending}
            className="w-full rounded-lg bg-gray-900 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            반 추가
          </button>
        </div>
      </div>
    </div>
  );
}
