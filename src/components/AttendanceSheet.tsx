"use client";

import React, { useEffect, useState, useTransition } from "react";
import { saveAttendance, addStudent, removeStudent, updateStudent, reorderStudents, moveStudent, deleteTalentLogsBulk } from "@/app/actions";
import type { AttendanceStatus, Student, TalentLog, VisitType } from "@/lib/types";
import { GRADE_OPTIONS, koreanGradeLabelForYear, normalizeGrade } from "@/lib/grades";
import { formatStudentDisplayName } from "@/lib/display-name";
import { addDays } from "@/lib/dates";
import { isRegularGroup, isVisitorGroup } from "@/lib/groups";
import {
  DEFAULT_SHORT_TERM_DAYS,
  VISIT_TYPE_OPTIONS,
  getVisitBadge,
} from "@/lib/visitors";
import {
  computeStudentStat,
  filterTalentLogsByYear,
  formatSignedAmount,
  rateTextColor,
  sumTalentLogs,
  type StudentStat,
} from "@/lib/attendance";
import {
  adjustSummaryForGroup,
  formatAttendanceSummaryText,
  type WeeklyAttendanceSummaryDetail,
} from "@/lib/attendance-summary";
import { StudentDetailSheet } from "@/components/StudentDetailSheet";
import { BulkTalentModal, type BulkTalentGroup } from "@/components/BulkTalentModal";
import { CopyButton } from "@/components/CopyButton";
import { NewFriendChecklist } from "@/components/NewFriendChecklist";
import { Spinner } from "@/components/Spinner";

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length < 4) return digits;
  if (digits.length < 8) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; activeClass: string }[] = [
  { value: "present", label: "출석", activeClass: "border-emerald-500 bg-emerald-50 text-emerald-700 font-semibold" },
  { value: "absent", label: "결석", activeClass: "border-rose-400 bg-rose-50 text-rose-700 font-semibold" },
];

const DEFAULT_STATUS: AttendanceStatus = "present";

function StudentEditForm({
  student,
  groupId,
  today,
  onCancel,
  onSaved,
  onMoved,
  allGroups,
  isPending,
  startTransition,
  allowMove = true,
}: {
  student: Student;
  groupId: string;
  today: string;
  onCancel: () => void;
  onSaved: (updated: Student) => void;
  onMoved: (studentId: string) => void;
  allGroups: { id: string; name: string }[];
  isPending: boolean;
  startTransition: (fn: () => Promise<void>) => void;
  allowMove?: boolean;
}) {
  const [name, setName] = useState(student.name);
  const [grade, setGrade] = useState(normalizeGrade(student.grade) ?? student.grade ?? "");
  const [dob, setDob] = useState(student.dob ?? "");
  const [contact, setContact] = useState(student.contactInfo ?? "");
  const [firstVisit, setFirstVisit] = useState(student.firstVisitDate ?? "");
  const [visitType, setVisitType] = useState<VisitType | null>(student.visitType);
  const [visitEnd, setVisitEnd] = useState(student.visitEndDate ?? "");
  const [note, setNote] = useState(student.note ?? "");
  const [convertToRegular, setConvertToRegular] = useState(true);
  const [targetGroup, setTargetGroup] = useState(groupId);

  // 방문(G)·신규(N) 반이거나 이미 방문 유형이 있는 학생만 3버튼 노출
  const showVisitType = isVisitorGroup(groupId) || student.visitType !== null;
  const hasVisitInfo = student.visitType !== null || student.visitEndDate !== null;
  const movingToRegular = targetGroup !== groupId && isRegularGroup(targetGroup);
  const willClearVisitInfo = movingToRegular && hasVisitInfo && convertToRegular;

  function selectVisitType(next: VisitType) {
    // 선택한 버튼을 다시 누르면 해제 (정규 학생)
    if (visitType === next) {
      setVisitType(null);
      setVisitEnd("");
      return;
    }
    setVisitType(next);
    if (next === "short_term") {
      if (!visitEnd) setVisitEnd(addDays(firstVisit || today, DEFAULT_SHORT_TERM_DAYS));
    } else {
      setVisitEnd("");
    }
  }

  function handleFirstVisitChange(value: string) {
    const previousAuto =
      visitEnd !== "" &&
      firstVisit !== "" &&
      visitEnd === addDays(firstVisit, DEFAULT_SHORT_TERM_DAYS);
    setFirstVisit(value);
    if (visitType === "short_term" && value && (visitEnd === "" || previousAuto)) {
      setVisitEnd(addDays(value, DEFAULT_SHORT_TERM_DAYS));
    }
  }

  function handleSave() {
    if (!name.trim()) return;
    const nextVisitType = visitType;
    const nextVisitEnd = nextVisitType === "short_term" ? visitEnd || null : null;
    const nextNote = note.trim() || null;
    startTransition(async () => {
      await updateStudent(
        student.id,
        groupId,
        name.trim(),
        grade.trim() || undefined,
        dob || undefined,
        contact.trim() || undefined,
        firstVisit || null,
        nextVisitType,
        nextVisitEnd,
        nextNote
      );
      onSaved({
        ...student,
        name: name.trim(),
        grade: grade.trim() || null,
        dob: dob || null,
        contactInfo: contact.trim() || null,
        firstVisitDate: firstVisit || null,
        visitType: nextVisitType,
        visitEndDate: nextVisitEnd,
        note: nextNote,
      });
      onCancel();
    });
  }

  return (
    <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="이름"
        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
      />
      <div>
        <p className="mb-1 text-[13px] font-medium text-gray-500">
          학년 <span className="font-normal">(2027학년도 기준)</span>
        </p>
        <select
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
        >
          <option value="">학년 (선택)</option>
          {grade && !GRADE_OPTIONS.some((o) => o.value === grade) && (
            <option value={grade}>{grade}</option>
          )}
          {GRADE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <p className="mb-1 text-[13px] font-medium text-gray-500">생년월일 (선택)</p>
        <input
          type="date"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
        />
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <p className="text-[13px] font-medium text-gray-500">첫 방문일</p>
          {firstVisit && (
            <button
              type="button"
              onClick={() => setFirstVisit("")}
              className="rounded-md border border-gray-300 bg-white px-2 py-0.5 text-[13px] font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-100 active:scale-[0.97]"
            >
              비우기
            </button>
          )}
        </div>
        <input
          type="date"
          value={firstVisit}
          onChange={(e) => handleFirstVisitChange(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
        />
        <p className="mt-1 text-[13px] text-gray-500">
          이 날짜 이후 주수로 출석률을 계산해요.
        </p>
      </div>

      {showVisitType && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
          <p className="mb-1.5 text-[13px] font-medium text-gray-600">방문 유형</p>
          <div className="flex gap-1.5">
            {VISIT_TYPE_OPTIONS.map((o) => {
              const active = visitType === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => selectVisitType(o.value)}
                  className={`flex-1 rounded-lg py-2 text-[14px] font-semibold ring-1 transition-colors ${
                    active
                      ? "bg-honey-100 text-honey-700 ring-honey-300"
                      : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[13px] text-gray-500">
            다시 누르면 해제(정규 학생)
          </p>
          {visitType === "short_term" && (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between">
                <p className="text-[13px] font-medium text-gray-500">종료 예정일</p>
                {visitEnd && (
                  <button
                    type="button"
                    onClick={() => setVisitEnd("")}
                    className="rounded-md border border-gray-300 bg-white px-2 py-0.5 text-[13px] font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-100 active:scale-[0.97]"
                  >
                    비우기
                  </button>
                )}
              </div>
              <input
                type="date"
                value={visitEnd}
                onChange={(e) => setVisitEnd(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
              />
            </div>
          )}
        </div>
      )}

      <div>
        <p className="mb-1 text-[13px] font-medium text-gray-500">메모 (선택)</p>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="예: 미국에서 2주 방문 · 이름 확인 필요"
          maxLength={120}
          className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
        />
      </div>

      <input
        type="tel"
        value={contact}
        onChange={(e) => setContact(formatPhone(e.target.value))}
        placeholder="010-0000-0000"
        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none"
      />
      {allowMove && allGroups.filter((g) => g.id !== groupId).length > 0 && (
        <div className="rounded-lg border border-gray-200 p-2">
          <p className="mb-1.5 text-[13px] font-medium text-gray-500">그룹 이동</p>
          <div className="flex gap-2">
            <select
              value={targetGroup}
              onChange={(e) => setTargetGroup(e.target.value)}
              className="flex-1 rounded-lg border border-gray-200 px-2.5 py-2 text-[14px] focus:border-gray-900 focus:outline-none"
            >
              <option value={groupId}>현재 그룹 유지</option>
              {allGroups
                .filter((g) => g.id !== groupId)
                .map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (targetGroup === groupId) return;
                const targetName = allGroups.find((g) => g.id === targetGroup)?.name ?? targetGroup;
                const keepMsg = willClearVisitInfo
                  ? "방문 유형·종료 예정일은 비우고, 첫 방문일과 메모는 그대로 유지돼요."
                  : "첫 방문일(first_visit_date)과 메모는 그대로 유지돼요.";
                if (!confirm(`${student.name}을(를) ${targetName}으로 이동할까요?\n\n${keepMsg}`)) return;
                startTransition(async () => {
                  await moveStudent(student.id, groupId, targetGroup, {
                    clearVisitInfo: willClearVisitInfo,
                  });
                  onMoved(student.id);
                });
              }}
              disabled={targetGroup === groupId || isPending}
              className="rounded-lg bg-gray-900 px-3.5 py-2 text-[14px] font-semibold text-white disabled:opacity-40"
            >
              이동
            </button>
          </div>
          {movingToRegular && hasVisitInfo && (
            <label className="mt-2 flex items-start gap-2 text-[13px] text-gray-600">
              <input
                type="checkbox"
                checked={convertToRegular}
                onChange={(e) => setConvertToRegular(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 accent-honey-600"
              />
              <span>
                정규 학생로 전환 <span className="text-gray-500">(방문 유형·종료일 비우기)</span>
              </span>
            </label>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gray-900 py-2.5 text-[14px] font-semibold text-white active:scale-[0.98] disabled:opacity-60"
        >
          {isPending && <Spinner className="h-3.5 w-3.5" />}
          {isPending ? "저장 중…" : "저장"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-lg bg-gray-100 py-2.5 text-[14px] font-semibold text-gray-600"
        >
          취소
        </button>
      </div>
    </div>
  );
}

export function AttendanceSheet({
  groupId,
  weekDate,
  students,
  initialRecords,
  allGroups,
  year,
  weeks,
  statusByStudent,
  initialTalentLogs,
  talentAvailable,
  today,
  summaryDetail,
  talentGroupStudents,
  allTalentLogs,
  historicalRoster = false,
}: {
  groupId: string;
  weekDate: string;
  students: Student[];
  initialRecords: Record<string, AttendanceStatus>;
  allGroups: { id: string; name: string }[];
  year: number;
  weeks: string[];
  statusByStudent: Record<string, Record<string, AttendanceStatus>>;
  initialTalentLogs: TalentLog[];
  talentAvailable: boolean;
  today: string;
  summaryDetail: WeeklyAttendanceSummaryDetail;
  talentGroupStudents: BulkTalentGroup[];
  allTalentLogs: TalentLog[];
  /** 과거 연도 스냅샷 반 편성 — 현재 students 반을 바꾸는 이동·제외·추가·순서 변경은 잠가요 */
  historicalRoster?: boolean;
}) {
  const isTeacherGroup = groupId === "TEACHER";
  const rosterLocked = historicalRoster;
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(students.map((s) => [s.id, initialRecords[s.id] ?? DEFAULT_STATUS]))
  );
  const [orderedStudents, setOrderedStudents] = useState<Student[]>(students);
  const [weekList, setWeekList] = useState<string[]>(weeks);
  const [yearStatus, setYearStatus] = useState(statusByStudent);
  const [talentLogs, setTalentLogs] = useState<TalentLog[]>(initialTalentLogs);
  const [allLogs, setAllLogs] = useState<TalentLog[]>(allTalentLogs);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [toast, setToast] = useState<{ message: string; undoIds?: string[] } | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);
  const [sheetStudentId, setSheetStudentId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newGrade, setNewGrade] = useState("");
  const [newDob, setNewDob] = useState("");
  const [newFirstVisit, setNewFirstVisit] = useState("");
  const [newContact, setNewContact] = useState("");
  const [newVisitType, setNewVisitType] = useState<VisitType | null>(null);
  const [newVisitEnd, setNewVisitEnd] = useState("");
  const [newNote, setNewNote] = useState("");

  // 방문(G) · 신규(N) 반에서 추가할 때만 방문 유형 3버튼 노출
  const showAddVisitType = isVisitorGroup(groupId);

  const presentCount = Object.values(statuses).filter((s) => s === "present").length;

  function setStatus(studentId: string, status: AttendanceStatus) {
    setStatuses((prev) => ({ ...prev, [studentId]: status }));
    setMessage(null);
  }

  /** 이 학생의 연도별 주일 상태 (저장된 기록 기준 — 저장한 주는 저장 직후 반영) */
  function statusMapFor(studentId: string): Record<string, AttendanceStatus> {
    return yearStatus[studentId] ?? {};
  }

  function statFor(student: Student): StudentStat {
    const stat = computeStudentStat(weekList, statusMapFor(student.id), student.firstVisitDate);
    return { ...stat, studentId: student.id };
  }

  function logsFor(studentId: string): TalentLog[] {
    return talentLogs
      .filter((log) => log.studentId === studentId)
      .sort(
        (a, b) =>
          b.logDate.localeCompare(a.logDate) ||
          (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
      );
  }

  /** 해당 연도 달란트만 (출석 달란트 = 해당 연도 presentCount 와 같은 연도로 합산) */
  function yearLogsFor(studentId: string): TalentLog[] {
    return filterTalentLogsByYear(logsFor(studentId), year);
  }

  function handleLogAdded(log: TalentLog) {
    setTalentLogs((prev) => [log, ...prev]);
    setAllLogs((prev) => [log, ...prev]);
  }

  function handleLogDeleted(id: string) {
    setTalentLogs((prev) => prev.filter((log) => log.id !== id));
    setAllLogs((prev) => prev.filter((log) => log.id !== id));
  }

  /** 달란트 일괄 적립 직후 — 토스트 + 되돌리기 */
  function handleBulkAdded(newLogs: TalentLog[], skippedCount: number) {
    setAllLogs((prev) => [...newLogs, ...prev]);
    setTalentLogs((prev) => {
      const ids = new Set(orderedStudents.map((s) => s.id));
      return [...newLogs.filter((log) => ids.has(log.studentId)), ...prev];
    });
    setShowBulkModal(false);
    const first = newLogs[0];
    const reasonLabel = first?.reason ? `'${first.reason}' ` : "";
    const amountLabel = first ? formatSignedAmount(first.amount) : "";
    setToast({
      message: `${reasonLabel}${amountLabel} 달란트 · ${newLogs.length}명 적립${
        skippedCount > 0 ? ` (중복 ${skippedCount}명 제외)` : ""
      }`,
      undoIds: newLogs.map((log) => log.id),
    });
  }

  async function handleUndoBulk() {
    if (!toast?.undoIds || toast.undoIds.length === 0 || isUndoing) return;
    const ids = toast.undoIds;
    setIsUndoing(true);
    const result = await deleteTalentLogsBulk(ids);
    setIsUndoing(false);
    if (!result.ok) {
      setToast({ message: result.error ?? "되돌리지 못했어요." });
      return;
    }
    const idSet = new Set(ids);
    setAllLogs((prev) => prev.filter((log) => !idSet.has(log.id)));
    setTalentLogs((prev) => prev.filter((log) => !idSet.has(log.id)));
    setToast({ message: `되돌렸어요 — ${ids.length}건 삭제` });
  }

  // 토스트 자동 숨김 (8초)
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  // 저장 직후 복사용 요약 — 지금 화면의 이 반 출석(로컬 상태)을 반영
  const adjustedSummary = adjustSummaryForGroup(summaryDetail, groupId, presentCount);
  const summaryCopyText = formatAttendanceSummaryText(adjustedSummary);

  // 드래그 (PC)
  function handleDragStart(index: number) {
    if (rosterLocked) return;
    setDragIndex(index);
  }

  function handleDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    const next = [...orderedStudents];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(index, 0, moved);
    setOrderedStudents(next);
    setDragIndex(index);
  }

  function handleDragEnd() {
    setDragIndex(null);
    const updates = orderedStudents.map((s, i) => ({ id: s.id, sort_order: i + 1 }));
    startTransition(async () => {
      await reorderStudents(updates);
    });
  }

  // 터치 (모바일) - 롱프레스 후 드래그
  const touchDragIndex = React.useRef<number | null>(null);
  const longPressTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isDraggingTouch, setIsDraggingTouch] = useState(false);

  function handleTouchStart(e: React.TouchEvent, index: number) {
    if (rosterLocked) return;
    longPressTimer.current = setTimeout(() => {
      touchDragIndex.current = index;
      setDragIndex(index);
      setIsDraggingTouch(true);
      // 진동 피드백 (지원하는 기기에서)
      if (navigator.vibrate) navigator.vibrate(50);
    }, 400); // 400ms 롱프레스
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!isDraggingTouch || touchDragIndex.current === null) {
      // 롱프레스 전에 움직이면 타이머 취소
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      return;
    }
    e.preventDefault();

    const touch = e.touches[0];
    const elements = document.elementsFromPoint(touch.clientX, touch.clientY);
    const liEl = elements.find((el) => el.getAttribute("data-student-index") !== null);
    if (!liEl) return;

    const targetIndex = Number(liEl.getAttribute("data-student-index"));
    if (targetIndex === touchDragIndex.current) return;

    const next = [...orderedStudents];
    const [moved] = next.splice(touchDragIndex.current, 1);
    next.splice(targetIndex, 0, moved);
    setOrderedStudents(next);
    touchDragIndex.current = targetIndex;
    setDragIndex(targetIndex);
  }

  function handleTouchEnd() {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    if (isDraggingTouch) {
      setIsDraggingTouch(false);
      setDragIndex(null);
      touchDragIndex.current = null;
      const updates = orderedStudents.map((s, i) => ({ id: s.id, sort_order: i + 1 }));
      startTransition(async () => {
        await reorderStudents(updates);
      });
    }
  }

  function handleSave() {
    startTransition(async () => {
      const records = orderedStudents.map((s) => ({
        studentId: s.id,
        status: statuses[s.id] ?? DEFAULT_STATUS,
      }));
      const result = await saveAttendance(groupId, weekDate, records);
      setMessage(result.ok ? "저장했어요" : result.error ?? "저장하지 못했어요");
      if (result.ok) {
        // 저장한 주의 출석을 연간 통계에 바로 반영 (이번 주가 올해 첫 기록이면 분모에도 추가)
        // 다른 연도의 주일이면 이번 연도 통계(year의 weeks)에는 넣지 않아요 — 기록 연도를 섞지 않기 위해
        if (weekDate.startsWith(`${year}-`)) {
          setYearStatus((prev) => {
            const next = { ...prev };
            orderedStudents.forEach((s) => {
              next[s.id] = { ...(next[s.id] ?? {}), [weekDate]: statuses[s.id] ?? DEFAULT_STATUS };
            });
            return next;
          });
          setWeekList((prev) =>
            prev.includes(weekDate) ? prev : [...prev, weekDate].sort((a, b) => b.localeCompare(a))
          );
        }
      }
    });
  }

  function openAddForm() {
    // 방문(G) · 신규(N) 반에서 추가할 때는 첫 방문일 기본값을 오늘로
    setNewFirstVisit(groupId === "G" || groupId === "N" ? today : "");
    setNewVisitType(null);
    setNewVisitEnd("");
    setNewNote("");
    setShowAddForm(true);
  }

  function selectNewVisitType(next: VisitType) {
    if (newVisitType === next) {
      setNewVisitType(null);
      setNewVisitEnd("");
      return;
    }
    setNewVisitType(next);
    if (next === "short_term") {
      if (!newVisitEnd) setNewVisitEnd(addDays(newFirstVisit || today, DEFAULT_SHORT_TERM_DAYS));
    } else {
      setNewVisitEnd("");
    }
  }

  function handleNewFirstVisitChange(value: string) {
    const previousAuto =
      newVisitEnd !== "" &&
      newFirstVisit !== "" &&
      newVisitEnd === addDays(newFirstVisit, DEFAULT_SHORT_TERM_DAYS);
    setNewFirstVisit(value);
    if (newVisitType === "short_term" && value && (newVisitEnd === "" || previousAuto)) {
      setNewVisitEnd(addDays(value, DEFAULT_SHORT_TERM_DAYS));
    }
  }

  function handleAddStudent() {
    if (!newName.trim()) return;
    startTransition(async () => {
      const result = await addStudent(
        groupId,
        newName.trim(),
        newGrade.trim() || undefined,
        newDob || undefined,
        newContact.trim() || undefined,
        newFirstVisit || null,
        showAddVisitType ? newVisitType : null,
        showAddVisitType && newVisitType === "short_term" ? newVisitEnd || null : null,
        newNote.trim() || null
      );
      if (result.ok && result.student) {
        setOrderedStudents((prev) => [...prev, result.student! as Student]);
        setStatuses((prev) => ({ ...prev, [result.student!.id]: DEFAULT_STATUS }));
      }
      setNewName("");
      setNewGrade("");
      setNewDob("");
      setNewFirstVisit("");
      setNewContact("");
      setNewVisitType(null);
      setNewVisitEnd("");
      setNewNote("");
      setShowAddForm(false);
    });
  }

  function handleRemoveStudent(studentId: string) {
    const target = orderedStudents.find((s) => s.id === studentId);
    const label = target ? formatStudentDisplayName(target.name) : "이 학생";
    if (!confirm(`${label}을(를) 반 명단에서 제외할까요?\n(출석 기록은 보존돼요.)`)) return;
    startTransition(async () => {
      const result = await removeStudent(studentId, groupId);
      if (result.ok) {
        setOrderedStudents((prev) => prev.filter((s) => s.id !== studentId));
        setStatuses((prev) => {
          const next = { ...prev };
          delete next[studentId];
          return next;
        });
        if (sheetStudentId === studentId) setSheetStudentId(null);
      }
    });
  }

  function handleStudentUpdated(updated: Student) {
    setOrderedStudents((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
  }

  function handleStudentMoved(studentId: string) {
    setOrderedStudents((prev) => prev.filter((s) => s.id !== studentId));
    if (sheetStudentId === studentId) setSheetStudentId(null);
  }

  const sheetStudent = sheetStudentId
    ? orderedStudents.find((s) => s.id === sheetStudentId) ?? null
    : null;

  return (
    <div>
      {/* 출석 요약 헤더 */}
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-butter-200 bg-butter-100 px-4 py-3.5">
        <div>
          <p className="text-[13px] font-semibold text-ink-soft">출석</p>
          <p className="text-[22px] font-bold text-gray-900">
            {presentCount}
            <span className="text-[15px] font-medium text-ink-soft"> / {orderedStudents.length}</span>
          </p>
        </div>
        <div className="flex gap-3 text-[13px] font-medium text-ink-soft">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            출석
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-gray-400" />
            결석
          </span>
        </div>
      </div>

      {/* 달란트 여러 명 일괄 적립 — G/N 방문 반은 달란트 제외라 숨김 (과거 연도 스냅샷 보기에선 현재 반 기준 모달이라 숨김) */}
      {!rosterLocked && !isTeacherGroup && !isVisitorGroup(groupId) && talentAvailable && talentGroupStudents.length > 0 && (
        <button
          type="button"
          onClick={() => setShowBulkModal(true)}
          className="mb-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-honey-300 bg-honey-100 py-3 text-[15px] font-semibold text-honey-700 transition-colors hover:bg-honey-200 active:scale-[0.99]"
        >
          <span>⭐</span> 여러 명에게 달란트 주기
        </button>
      )}

      {/* 학생 목록 */}
      <ul className="space-y-2">
        {orderedStudents.map((student, index) => {
          if (editingId === student.id) {
            return (
              <li key={student.id} className="rounded-2xl bg-white p-4 border border-gray-200">
                <StudentEditForm
                  student={student}
                  groupId={groupId}
                  today={today}
                  onCancel={() => setEditingId(null)}
                  onSaved={handleStudentUpdated}
                  onMoved={handleStudentMoved}
                  allGroups={allGroups}
                  isPending={isPending}
                  startTransition={startTransition}
                  allowMove={!rosterLocked}
                />
              </li>
            );
          }

          const stat = isTeacherGroup ? null : statFor(student);
          // G(방문)·N(신규) 반은 달란트 카운팅 제외 (정규반 등록 시 first_visit_date 이후 출석이 자동 반영)
          const visitorTalentExcluded = isVisitorGroup(groupId);
          const totalTalent =
            stat && !visitorTalentExcluded
              ? stat.presentCount + sumTalentLogs(yearLogsFor(student.id))
              : 0;
          const visitBadge = getVisitBadge(student.visitType, student.visitEndDate, today);
          // 표시용으로만 보고 있는 주일의 연도(year) 기준 학년으로 보정 (DB students.grade 원본은 그대로)
          // 교사 반은 grade 칸을 학년이 아닌 메모로 쓰므로 원문 그대로 보여줘요.
          const gradeText = student.grade
            ? isTeacherGroup
              ? student.grade
              : koreanGradeLabelForYear(student.grade, year) || student.grade
            : "";

          return (
            <li
              key={student.id}
              data-student-index={index}
              draggable={!rosterLocked}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              onTouchStart={(e) => handleTouchStart(e, index)}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              className={`rounded-2xl bg-white p-4 border border-gray-200 transition-opacity ${
                dragIndex === index ? "opacity-50" : "opacity-100"
              }`}
              style={{ touchAction: isDraggingTouch ? "none" : "auto" }}
            >
              <div className="mb-2.5 flex items-start gap-2">
                {/* 드래그 핸들 */}
                <span className="mt-0.5 cursor-grab shrink-0 text-gray-400 active:cursor-grabbing">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                  </svg>
                </span>
                {/* 번호 */}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[13px] font-semibold text-gray-500">
                  {index + 1}
                </span>
                {/* 이름/학년/연락처 */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[17px] font-bold leading-snug text-gray-900">
                      {formatStudentDisplayName(student.name)}
                    </p>
                    {visitBadge && (
                      <span
                        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-semibold ring-1 ${visitBadge.className}`}
                      >
                        {visitBadge.label}
                      </span>
                    )}
                  </div>
                  {student.note && (
                    <p className="mt-0.5 truncate text-[13px] text-gray-500" title={student.note}>
                      {student.note}
                    </p>
                  )}
                  {(gradeText || student.dob) && (
                    <p className="mt-0.5 text-[13px] font-semibold text-gray-600">
                      {gradeText}
                      {gradeText && student.dob && " · "}
                      {student.dob}
                    </p>
                  )}
                  {student.contactInfo && (
                    <a
                      href={`tel:${student.contactInfo.replace(/\D/g, "")}`}
                      className="text-[13px] text-gray-500 underline underline-offset-2 hover:text-gray-900"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {student.contactInfo}
                    </a>
                  )}

                  {/* 출석률 · 달란트 · 첫 방문일 배지 (교사 반은 숨김) */}
                  {stat && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSheetStudentId(student.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[13px] font-semibold ring-1 ring-gray-200 hover:bg-gray-50"
                      >
                        <span className="text-gray-500">출석</span>
                        <span className={rateTextColor(stat.percentage)}>
                          {stat.percentage === null ? "-" : `${stat.percentage}%`}
                        </span>
                        <span className="font-normal text-gray-500">
                          ({stat.presentCount}/{stat.eligibleWeeks})
                        </span>
                      </button>
                      {talentAvailable &&
                        (visitorTalentExcluded ? (
                          <span className="inline-flex items-center rounded-full bg-gray-50 px-2.5 py-1 text-[13px] font-medium text-gray-500 ring-1 ring-gray-200">
                            정규반 등록 시 자동 반영
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSheetStudentId(student.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-honey-100 px-2.5 py-1 text-[13px] font-semibold text-honey-700 ring-1 ring-honey-300 hover:bg-honey-200"
                          >
                            ⭐ {totalTalent}
                          </button>
                        ))}
                      {student.firstVisitDate && (
                        <span className="inline-flex items-center rounded-full bg-gray-50 px-2.5 py-1 text-[13px] font-medium text-gray-500 ring-1 ring-gray-200">
                          첫 방문 {student.firstVisitDate}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 새친구 체크리스트 — G(방문)·N(신규) 반 학생 카드에만: 연락처 · 밴드 초대 딱 2개 */}
                  {isVisitorGroup(groupId) && (
                    <NewFriendChecklist
                      studentId={student.id}
                      groupId={groupId}
                      contactInfo={student.contactInfo}
                      bandInvitedAt={student.bandInvitedAt}
                      today={today}
                      onChange={(next) =>
                        handleStudentUpdated({ ...student, bandInvitedAt: next })
                      }
                    />
                  )}
                </div>
                {/* Edit/Remove 버튼 */}
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingId(student.id)}
                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-[13px] font-semibold text-gray-700 shadow-sm transition-colors hover:border-gray-400 hover:bg-gray-50 active:scale-[0.97]"
                  >
                    수정
                  </button>
                  {!rosterLocked && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStudent(student.id)}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 active:scale-[0.97]"
                    >
                      제외
                    </button>
                  )}
                </div>
              </div>

              {/* 출석 버튼 */}
              <div className="flex gap-1">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(student.id, opt.value)}
                    className={`flex-1 rounded-lg border py-2.5 text-[14px] font-semibold transition-colors ${
                      statuses[student.id] === opt.value
                        ? opt.activeClass
                        : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      {/* 추가 폼 — 과거 연도 스냅샷 보기에선 현재 반에 학생을 추가하므로 숨김 */}
      {!rosterLocked && (
      <div className="mt-3">
        {showAddForm ? (
          <div className="space-y-2 rounded-2xl bg-white p-4 border border-gray-200">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="이름"
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
            />
            <div>
              <p className="mb-1 text-[13px] font-medium text-gray-500">
                학년 <span className="font-normal">(2027학년도 기준)</span>
              </p>
              <select
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              >
                <option value="">학년 (선택)</option>
                {GRADE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="mb-1 text-[13px] font-medium text-gray-500">생년월일 (선택)</p>
              <input
                type="date"
                value={newDob}
                onChange={(e) => setNewDob(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <p className="text-[13px] font-medium text-gray-500">첫 방문일</p>
                {newFirstVisit && (
                  <button
                    type="button"
                    onClick={() => setNewFirstVisit("")}
                    className="rounded-md border border-gray-300 bg-white px-2 py-0.5 text-[13px] font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-100 active:scale-[0.97]"
                  >
                    비우기
                  </button>
                )}
              </div>
              <input
                type="date"
                value={newFirstVisit}
                onChange={(e) => handleNewFirstVisitChange(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              />
              <p className="mt-1 text-[13px] text-gray-500">
                {groupId === "G" || groupId === "N"
                  ? "오늘 날짜가 기본으로 들어가요."
                  : "넣으면 그 날짜 이후 주수로 출석률을 계산해요."}
              </p>
            </div>
            {showAddVisitType && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <p className="mb-1.5 text-[13px] font-medium text-gray-600">방문 유형</p>
                <div className="flex gap-1.5">
                  {VISIT_TYPE_OPTIONS.map((o) => {
                    const active = newVisitType === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => selectNewVisitType(o.value)}
                        className={`flex-1 rounded-lg py-2 text-[14px] font-semibold ring-1 transition-colors ${
                          active
                            ? "bg-honey-100 text-honey-700 ring-honey-300"
                            : "bg-white text-gray-600 ring-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[13px] text-gray-500">
                  다시 누르면 해제
                </p>
                {newVisitType === "short_term" && (
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between">
                      <p className="text-[13px] font-medium text-gray-500">종료 예정일</p>
                      {newVisitEnd && (
                        <button
                          type="button"
                          onClick={() => setNewVisitEnd("")}
                          className="rounded-md border border-gray-300 bg-white px-2 py-0.5 text-[13px] font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-100 active:scale-[0.97]"
                        >
                          비우기
                        </button>
                      )}
                    </div>
                    <input
                      type="date"
                      value={newVisitEnd}
                      onChange={(e) => setNewVisitEnd(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
                    />
                  </div>
                )}
              </div>
            )}
            <div>
              <p className="mb-1 text-[13px] font-medium text-gray-500">메모 (선택)</p>
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="예: 미국에서 2주 방문 · 이름 확인 필요"
                maxLength={120}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
              />
            </div>
            <input
              type="tel"
              value={newContact}
              onChange={(e) => setNewContact(formatPhone(e.target.value))}
              placeholder="010-0000-0000"
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-[15px] focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-100"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAddStudent}
                disabled={isPending}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gray-900 py-2.5 text-[14px] font-semibold text-white active:scale-[0.98] disabled:opacity-60"
              >
                {isPending && <Spinner className="h-3.5 w-3.5" />}
                {isPending ? "추가 중…" : "추가"}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="flex-1 rounded-lg bg-gray-100 py-2.5 text-[14px] font-semibold text-gray-600"
              >
                취소
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={openAddForm}
            className="w-full rounded-2xl border border-dashed border-gray-300 py-3.5 text-[14px] font-semibold text-gray-500 hover:border-gray-400 hover:bg-gray-50 hover:text-gray-700"
          >
            + 학생 추가
          </button>
        )}
      </div>
      )}

      {rosterLocked && orderedStudents.length === 0 && (
        <p className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-6 text-center text-[14px] text-gray-500">
          이 주에는 이 반에 배정된 학생이 없어요.
        </p>
      )}

      {message && (
        <p className={`mt-3 text-center text-[14px] font-semibold ${message === "저장했어요" ? "text-emerald-600" : "text-rose-600"}`}>
          {message}
        </p>
      )}

      {/* 저장 직후: 주일 출석 요약 1탭 복사 (참관/OB/게스트 칸 없이 학생/교사 수만) */}
      {message === "저장했어요" && (
        <div className="mt-3 rounded-2xl bg-white p-4 border border-gray-200">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-gray-600">주일 출석 요약 (복사용)</p>
            <CopyButton text={summaryCopyText} label="출석 요약 복사" />
          </div>
          <p className="mt-1.5 break-keep rounded-lg bg-gray-50 px-2.5 py-2 text-[13px] leading-relaxed text-gray-600 ring-1 ring-gray-200/60">
            {summaryCopyText}
          </p>
        </div>
      )}

      {orderedStudents.length > 0 && (
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gray-900 py-4 text-[16px] font-bold text-white transition-colors hover:bg-gray-800 active:scale-[0.99] disabled:opacity-60"
        >
          {isPending && <Spinner />}
          {isPending ? "저장 중…" : "출석 저장"}
        </button>
      )}

      {/* 달란트 일괄 적립 토스트 + 되돌리기 */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-xl bg-gray-900 px-4 py-3 text-[13px] font-medium text-white shadow-lg">
          <span>{toast.message}</span>
          {toast.undoIds && toast.undoIds.length > 0 && (
            <button
              type="button"
              onClick={handleUndoBulk}
              disabled={isUndoing}
              className="font-bold text-white underline underline-offset-2 disabled:opacity-60"
            >
              {isUndoing ? "되돌리는 중…" : "되돌리기"}
            </button>
          )}
        </div>
      )}

      {/* 여러 명에게 달란트 주기 모달 */}
      {showBulkModal && (
        <BulkTalentModal
          groups={talentGroupStudents}
          logs={allLogs}
          today={today}
          initialGroupId={groupId}
          onClose={() => setShowBulkModal(false)}
          onAdded={handleBulkAdded}
        />
      )}

      {/* 학생 상세 · 달란트 바텀시트 */}
      {sheetStudent && (
        <StudentDetailSheet
          key={sheetStudent.id}
          student={sheetStudent}
          stat={statFor(sheetStudent)}
          logs={logsFor(sheetStudent.id)}
          year={year}
          today={today}
          groupId={groupId}
          talentAvailable={talentAvailable}
          onClose={() => setSheetStudentId(null)}
          onLogAdded={handleLogAdded}
          onLogDeleted={handleLogDeleted}
          onBandInvitedChange={(next) =>
            handleStudentUpdated({ ...sheetStudent, bandInvitedAt: next })
          }
        />
      )}
    </div>
  );
}
