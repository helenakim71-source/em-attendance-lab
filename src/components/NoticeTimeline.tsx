"use client";

import { useState, useTransition } from "react";
import { addNotice, updateNotice, deleteNotice } from "@/app/actions";
import { formatDate } from "@/lib/dates";
import type { Notice } from "@/lib/types";

export const TYPE_STYLES: Record<Notice["type"], { badge: string; dot: string; label: string }> = {
  event: { badge: "bg-honey-100 text-honey-700 ring-1 ring-honey-300", dot: "bg-honey-500", label: "행사" },
  announcement: { badge: "bg-[#F1F5F9] text-[#2C4A6E] ring-1 ring-[#D8E2EC]", dot: "bg-[#8FA8C2]", label: "공지" },
  holiday: { badge: "bg-[#F7F6F2] text-[#545149] ring-1 ring-[#E4E1D8]", dot: "bg-[#C9C4B8]", label: "휴강" },
};

export const TYPE_OPTIONS: { value: Notice["type"]; label: string }[] = [
  { value: "event", label: "행사" },
  { value: "announcement", label: "공지" },
  { value: "holiday", label: "휴강" },
];

export type NoticeFormState = { date: string; title: string; description: string; type: Notice["type"] };
const EMPTY_FORM: NoticeFormState = { date: "", title: "", description: "", type: "event" };

export function NoticeForm({
  initial,
  onCancel,
  onSubmit,
  isPending,
}: {
  initial: NoticeFormState;
  onCancel: () => void;
  onSubmit: (form: NoticeFormState) => void;
  isPending: boolean;
}) {
  const [form, setForm] = useState<NoticeFormState>(initial);
  return (
    <div className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4">
      <input
        type="date"
        value={form.date}
        onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
      />
      <input
        type="text"
        value={form.title}
        onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        placeholder="제목"
        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
      />
      <textarea
        value={form.description}
        onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        placeholder="내용 (선택)"
        rows={2}
        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
      />
      <select
        value={form.type}
        onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as Notice["type"] }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
      >
        {TYPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSubmit(form)}
          disabled={isPending || !form.date || !form.title.trim()}
          className="flex-1 rounded-xl bg-gray-900 py-2.5 text-[14px] font-semibold text-white disabled:opacity-40"
        >
          저장
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl bg-gray-100 py-2.5 text-[14px] font-semibold text-gray-600"
        >
          취소
        </button>
      </div>
    </div>
  );
}

export function NoticeItem({
  notice,
  onEdit,
  onDelete,
}: {
  notice: Notice;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const style = TYPE_STYLES[notice.type];
  return (
    <li className="relative pl-6">
      <span className={`absolute left-0 top-2 h-2.5 w-2.5 rounded-full ring-4 ring-[#FDFCF9] ${style.dot}`} />
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${style.badge}`}>
              {style.label}
            </span>
            <time className="text-[13px] text-gray-500">{formatDate(notice.date)}</time>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onEdit} className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[13px] font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 hover:border-gray-400 active:scale-[0.97]">
              수정
            </button>
            <button type="button" onClick={onDelete} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 active:scale-[0.97]">
              삭제
            </button>
          </div>
        </div>
        <h3 className="text-[16px] font-bold leading-snug text-gray-900">{notice.title}</h3>
        {notice.description && (
          <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-gray-600">{notice.description}</p>
        )}
      </div>
    </li>
  );
}

export function NoticeTimeline({ notices }: { notices: Notice[] }) {
  const [isPending, startTransition] = useTransition();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const sorted = [...notices].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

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

  return (
    <div>
      {showAddForm ? (
        <div className="mb-4">
          <NoticeForm initial={EMPTY_FORM} onCancel={() => setShowAddForm(false)} onSubmit={handleAdd} isPending={isPending} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="mb-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-gray-300 py-3.5 text-[14px] font-semibold text-gray-500 transition-colors hover:border-gray-400 hover:bg-gray-50 hover:text-gray-900"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          공지 추가
        </button>
      )}

      {sorted.length === 0 ? (
        <p className="text-center text-[14px] text-gray-500">아직 공지가 없어요.</p>
      ) : (
        <ol className="relative ml-1 space-y-4 border-l-2 border-gray-200">
          {sorted.map((notice) =>
            editingId === notice.id ? (
              <li key={notice.id} className="relative pl-6">
                <span className="absolute left-0 top-2 h-2.5 w-2.5 rounded-full bg-honey-500 ring-4 ring-[#FDFCF9]" />
                <NoticeForm
                  initial={{ date: notice.date, title: notice.title, description: notice.description ?? "", type: notice.type }}
                  onCancel={() => setEditingId(null)}
                  onSubmit={(form) => handleUpdate(notice.id, form)}
                  isPending={isPending}
                />
              </li>
            ) : (
              <NoticeItem key={notice.id} notice={notice} onEdit={() => setEditingId(notice.id)} onDelete={() => handleDelete(notice.id)} />
            )
          )}
        </ol>
      )}
    </div>
  );
}
