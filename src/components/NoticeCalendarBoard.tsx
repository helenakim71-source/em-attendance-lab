"use client";

import { useMemo, useState, useTransition } from "react";
import { addNotice, updateNotice, deleteNotice } from "@/app/actions";
import {
  NoticeForm,
  NoticeItem,
  NoticeTimeline,
  TYPE_STYLES,
  type NoticeFormState,
} from "@/components/NoticeTimeline";
import { formatDate } from "@/lib/dates";
import type { Notice } from "@/lib/types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const LEGEND: { type: Notice["type"]; label: string }[] = [
  { type: "event", label: "행사" },
  { type: "announcement", label: "공지" },
  { type: "holiday", label: "휴강" },
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

const NAV_BUTTON_CLASS =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-gray-600 transition-all hover:bg-honey-100 hover:text-honey-700 active:scale-[0.94]";

const ADD_BUTTON_CLASS =
  "mb-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-gray-300 py-3.5 text-[14px] font-semibold text-gray-500 transition-colors hover:border-gray-400 hover:bg-gray-50 hover:text-gray-900";

/** 공지 탭 상단 [달력 | 목록] 전환 — 기본은 달력 보기 */
export function NoticeBoard({ notices, today }: { notices: Notice[]; today: string }) {
  const [view, setView] = useState<"calendar" | "list">("calendar");

  const tabClass = (active: boolean) =>
    `rounded-xl py-2.5 text-[14px] font-semibold transition-colors active:scale-[0.99] ${
      active
        ? "bg-honey-100 text-honey-700 ring-1 ring-honey-300"
        : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
    }`;

  return (
    <div>
      <div
        role="tablist"
        aria-label="공지 보기 방식"
        className="mb-4 grid grid-cols-2 gap-1 rounded-2xl border border-gray-200 bg-white p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === "calendar"}
          onClick={() => setView("calendar")}
          className={tabClass(view === "calendar")}
        >
          달력
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "list"}
          onClick={() => setView("list")}
          className={tabClass(view === "list")}
        >
          목록
        </button>
      </div>

      {view === "calendar" ? (
        <NoticeCalendar notices={notices} today={today} />
      ) : (
        <NoticeTimeline notices={notices} />
      )}
    </div>
  );
}

function NoticeList({
  notices,
  editingId,
  onEdit,
  onUpdate,
  onDelete,
  isPending,
}: {
  notices: Notice[];
  editingId: string | null;
  onEdit: (id: string | null) => void;
  onUpdate: (id: string, form: NoticeFormState) => void;
  onDelete: (id: string) => void;
  isPending: boolean;
}) {
  return (
    <ol className="relative ml-1 space-y-4 border-l-2 border-gray-200">
      {notices.map((notice) =>
        editingId === notice.id ? (
          <li key={notice.id} className="relative pl-6">
            <span className="absolute left-0 top-2 h-2.5 w-2.5 rounded-full bg-honey-500 ring-4 ring-[#FDFCF9]" />
            <NoticeForm
              initial={{
                date: notice.date,
                title: notice.title,
                description: notice.description ?? "",
                type: notice.type,
              }}
              onCancel={() => onEdit(null)}
              onSubmit={(form) => onUpdate(notice.id, form)}
              isPending={isPending}
            />
          </li>
        ) : (
          <NoticeItem
            key={notice.id}
            notice={notice}
            onEdit={() => onEdit(notice.id)}
            onDelete={() => onDelete(notice.id)}
          />
        )
      )}
    </ol>
  );
}

function NoticeCalendar({ notices, today }: { notices: Notice[]; today: string }) {
  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7));

  const [isPending, startTransition] = useTransition();
  const [cursor, setCursor] = useState({ year: todayYear, month: todayMonth });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addDate, setAddDate] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const byDate = useMemo(() => {
    const map = new Map<string, Notice[]>();
    for (const notice of notices) {
      const key = notice.date.slice(0, 10);
      const list = map.get(key);
      if (list) list.push(notice);
      else map.set(key, [notice]);
    }
    return map;
  }, [notices]);

  const { year, month } = cursor;
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1, 12)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthPrefix = `${year}-${pad2(month)}`;
  const monthNotices = notices
    .filter((n) => n.date.slice(0, 7) === monthPrefix)
    .sort((a, b) => a.date.localeCompare(b.date));
  const selectedNotices = selectedDate ? (byDate.get(selectedDate) ?? []) : [];
  const defaultAddDate =
    year === todayYear && month === todayMonth ? today : `${monthPrefix}-01`;

  function resetForms() {
    setShowAddForm(false);
    setEditingId(null);
  }

  function moveMonth(delta: number) {
    setCursor((c) => shiftMonth(c.year, c.month, delta));
    setSelectedDate(null);
    resetForms();
  }

  function goToday() {
    setCursor({ year: todayYear, month: todayMonth });
    setSelectedDate(today);
    resetForms();
  }

  function toggleDate(dateStr: string) {
    setSelectedDate((prev) => (prev === dateStr ? null : dateStr));
    resetForms();
  }

  function openAdd(dateStr: string) {
    setAddDate(dateStr);
    setShowAddForm(true);
    setEditingId(null);
  }

  function handleAdd(form: NoticeFormState) {
    startTransition(async () => {
      await addNotice(form.date, form.title.trim(), form.type, form.description.trim() || undefined);
      setShowAddForm(false);
    });
  }

  function handleUpdate(id: string, form: NoticeFormState) {
    startTransition(async () => {
      await updateNotice(id, form.date, form.title.trim(), form.type, form.description.trim() || undefined);
      setEditingId(null);
    });
  }

  function handleDelete(id: string) {
    if (!confirm("이 공지를 삭제할까요?")) return;
    startTransition(async () => {
      await deleteNotice(id);
    });
  }

  const listProps = {
    editingId,
    onEdit: setEditingId,
    onUpdate: handleUpdate,
    onDelete: handleDelete,
    isPending,
  };

  return (
    <div>
      <section aria-label="월간 달력" className="rounded-2xl border border-gray-200 bg-white p-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="이전 달" className={NAV_BUTTON_CLASS}>
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </button>
          <p className="flex-1 text-center text-[17px] font-bold text-gray-900" aria-live="polite">
            {year}년 {month}월
          </p>
          <button type="button" onClick={() => moveMonth(1)} aria-label="다음 달" className={NAV_BUTTON_CLASS}>
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={goToday}
            className="ml-0.5 shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-gray-600 transition-colors hover:border-honey-300 hover:bg-honey-100 hover:text-honey-700 active:scale-[0.97]"
          >
            오늘
          </button>
        </div>

        <div className="mt-2 grid grid-cols-7 text-center text-[12px] font-semibold">
          {WEEKDAYS.map((weekday, i) => (
            <div
              key={weekday}
              className={`py-1 ${
                i === 0 ? "text-rose-500" : i === 6 ? "text-[#2C4A6E]" : "text-gray-500"
              }`}
            >
              {weekday}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((day, i) => {
            if (day === null) {
              return <div key={`blank-${i}`} aria-hidden="true" className="h-12" />;
            }
            const ds = dateKey(year, month, day);
            const dayNotices = byDate.get(ds) ?? [];
            const isSelected = selectedDate === ds;
            const isToday = today === ds;
            const weekday = i % 7;
            const weekdayColor =
              weekday === 0
                ? "text-rose-500"
                : weekday === 6
                  ? "text-[#2C4A6E]"
                  : "text-gray-800";

            return (
              <button
                key={ds}
                type="button"
                onClick={() => toggleDate(ds)}
                aria-pressed={isSelected}
                aria-label={`${month}월 ${day}일${isToday ? " 오늘" : ""}${
                  dayNotices.length > 0 ? ` 일정 ${dayNotices.length}건` : ""
                }`}
                data-date={ds}
                className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors active:scale-[0.96] ${
                  isSelected ? "bg-honey-100 ring-1 ring-honey-300" : "hover:bg-gray-50"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[14px] leading-none ${
                    isToday
                      ? "bg-honey-600 font-bold text-white"
                      : `font-medium ${weekdayColor}`
                  }`}
                >
                  {day}
                </span>
                <span className="flex h-1.5 items-center justify-center gap-0.5">
                  {dayNotices.slice(0, 3).map((notice) => (
                    <span
                      key={notice.id}
                      className={`h-1.5 w-1.5 rounded-full ${TYPE_STYLES[notice.type].dot}`}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-center gap-3 border-t border-gray-100 pt-2.5 text-[12px] text-gray-500">
          {LEGEND.map((item) => (
            <span key={item.type} className="flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${TYPE_STYLES[item.type].dot}`} />
              {item.label}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-4" aria-label="일정 목록">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          {selectedDate ? (
            <>
              <p className="min-w-0 truncate text-[15px] font-bold text-gray-900">
                {formatDate(selectedDate)}{" "}
                <span className="font-medium text-gray-500">· {selectedNotices.length}건</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(null);
                  resetForms();
                }}
                className="shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1 text-[13px] font-semibold text-gray-600 transition-colors hover:border-honey-300 hover:bg-honey-100 hover:text-honey-700 active:scale-[0.97]"
              >
                {month}월 전체 보기
              </button>
            </>
          ) : (
            <p className="text-[15px] font-bold text-gray-900">
              {month}월 일정{" "}
              <span className="font-medium text-gray-500">· {monthNotices.length}건</span>
            </p>
          )}
        </div>

        {showAddForm ? (
          <div className="mb-4">
            <NoticeForm
              key={addDate}
              initial={{ date: addDate, title: "", description: "", type: "event" }}
              onCancel={() => setShowAddForm(false)}
              onSubmit={handleAdd}
              isPending={isPending}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAdd(selectedDate ?? defaultAddDate)}
            className={ADD_BUTTON_CLASS}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            {selectedDate ? "이 날짜에 추가" : "일정 추가"}
          </button>
        )}

        {selectedDate ? (
          selectedNotices.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-gray-200 bg-white/60 py-6 text-center text-[14px] text-gray-500">
              이 날짜에는 일정이 없어요.
            </p>
          ) : (
            <NoticeList notices={selectedNotices} {...listProps} />
          )
        ) : monthNotices.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-gray-200 bg-white/60 py-6 text-center text-[14px] text-gray-500">
            이 달에는 일정이 없어요.
          </p>
        ) : (
          <NoticeList notices={monthNotices} {...listProps} />
        )}
      </section>
    </div>
  );
}
