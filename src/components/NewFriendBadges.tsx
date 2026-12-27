"use client";

import { useState } from "react";
import Link from "next/link";
import type { NewFriendItem, NewFriendSummary } from "@/lib/report";
import { groupShortLabel } from "@/lib/groups";

/**
 * 홈/리포트 상단 새친구 체크리스트 배지.
 * `연락처 없음 N명` · `밴드 미초대 N명` — 누르면 해당 학생 목록이 펼쳐져요.
 */
export function NewFriendBadges({ summary }: { summary: NewFriendSummary }) {
  const [open, setOpen] = useState<"contact" | "band" | null>(null);

  if (!summary || summary.total === 0) return null;

  const missingContact = summary.missingContact.length;
  const notInvited = summary.notInvited.length;

  function toggle(key: "contact" | "band") {
    setOpen((prev) => (prev === key ? null : key));
  }

  return (
    <div className="rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-stone-200/60">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-[11px] font-semibold text-stone-500">새친구 점검</span>
        <button
          type="button"
          onClick={() => toggle("contact")}
          aria-expanded={open === "contact"}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition-colors ${
            missingContact > 0
              ? "bg-rose-50 text-rose-700 ring-rose-200 hover:bg-rose-100"
              : "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
          }`}
        >
          연락처 없음 {missingContact}명
        </button>
        <button
          type="button"
          onClick={() => toggle("band")}
          aria-expanded={open === "band"}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition-colors ${
            notInvited > 0
              ? "bg-amber-50 text-amber-700 ring-amber-200 hover:bg-amber-100"
              : "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
          }`}
        >
          밴드 미초대 {notInvited}명
        </button>
      </div>

      {open && (
        <div className="mt-2 rounded-lg bg-stone-50 p-2.5 ring-1 ring-stone-200/60">
          <p className="mb-1.5 text-[11px] font-semibold text-stone-500">
            {open === "contact" ? "연락처 없는 새친구" : "밴드 아직 초대 안 한 새친구"}
          </p>
          {(open === "contact" ? summary.missingContact : summary.notInvited).length === 0 ? (
            <p className="text-xs text-emerald-700">없어요 — 모두 완료됐어요.</p>
          ) : (
            <ul className="space-y-1">
              {(open === "contact" ? summary.missingContact : summary.notInvited).map((item: NewFriendItem) => (
                <li key={item.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-medium text-stone-700">{item.name}</span>
                    <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-500 ring-1 ring-stone-200">
                      {groupShortLabel(item.groupId)}
                    </span>
                  </span>
                  <Link
                    href={`/groups/${item.groupId}`}
                    className="shrink-0 text-[11px] font-medium text-amber-700 underline hover:text-amber-800"
                  >
                    반 열기
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
