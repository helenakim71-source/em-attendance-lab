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

  const chip = (count: number) =>
    count > 0
      ? "bg-honey-100 text-honey-700 ring-honey-300 hover:bg-honey-200"
      : "bg-white text-gray-500 ring-gray-200 hover:bg-gray-50";

  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-0.5 text-[14px] font-bold text-gray-700">새친구 점검</span>
        <button
          type="button"
          onClick={() => toggle("contact")}
          aria-expanded={open === "contact"}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 transition-colors ${chip(missingContact)}`}
        >
          연락처 없음 {missingContact}명
        </button>
        <button
          type="button"
          onClick={() => toggle("band")}
          aria-expanded={open === "band"}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 transition-colors ${chip(notInvited)}`}
        >
          밴드 미초대 {notInvited}명
        </button>
      </div>

      {open && (
        <div className="mt-2.5 rounded-xl bg-gray-50 p-3 ring-1 ring-gray-200">
          <p className="mb-2 text-[13px] font-semibold text-gray-600">
            {open === "contact" ? "연락처 없는 새친구" : "밴드 아직 초대 안 한 새친구"}
          </p>
          {(open === "contact" ? summary.missingContact : summary.notInvited).length === 0 ? (
            <p className="text-[14px] text-gray-500">없어요 — 모두 완료됐어요.</p>
          ) : (
            <ul className="space-y-1.5">
              {(open === "contact" ? summary.missingContact : summary.notInvited).map((item: NewFriendItem) => (
                <li key={item.id} className="flex items-center justify-between gap-2 text-[14px]">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-semibold text-gray-800">{item.name}</span>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[13px] font-medium text-gray-500 ring-1 ring-gray-200">
                      {groupShortLabel(item.groupId)}
                    </span>
                  </span>
                  <Link
                    href={`/groups/${item.groupId}`}
                    className="shrink-0 rounded-lg border border-honey-300 bg-honey-100 px-2.5 py-1 text-[13px] font-semibold text-honey-700 shadow-sm transition-colors hover:bg-honey-200 active:scale-[0.97]"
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
