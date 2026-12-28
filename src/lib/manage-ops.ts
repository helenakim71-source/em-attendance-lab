import { getSupabase, isSupabaseConfigured } from "./supabase/client";
import { getKstToday, getKstYear } from "./dates";
import { computeStudentStat } from "./attendance";
import {
  BASE_GRADE_YEAR,
  gradeNumber,
  koreanGradeLabel,
  koreanGradeLabelForYear,
} from "./grades";
import { REGULAR_GROUP_IDS, groupOrderIndex, groupShortLabel } from "./groups";
import { formatStudentDisplayName } from "./display-name";
import { fetchAllAttendanceRows, fetchTalentLogs } from "./data";
import type { AttendanceStatus } from "./types";

/** 달란트 플리마켓 정산 대상 1명 (잔여 달란트 > 0) */
export interface SettlementTarget {
  id: string;
  name: string;
  groupId: string;
  groupLabel: string;
  gradeLabel: string;
  /** 해당 연도 출석 달란트 (= presentCount) */
  attendanceTalent: number;
  /** 해당 연도 추가 달란트 합계 (talent_logs.amount) */
  extraTalent: number;
  /** 잔여 달란트 = 출석 + 추가 (0보다 큼) */
  balance: number;
}

export interface MarketSettlementPreview {
  year: number;
  /** 정산 로그 날짜 (KST 오늘, YYYY-MM-DD) */
  logDate: string;
  /** 정산 로그 사유: "YYYY-MM-DD 플리마켓 전액 사용(정산)" */
  reason: string;
  targets: SettlementTarget[];
  totalTalent: number;
}

/** 졸업반(H) 이동 대상 1명 (정규 A~E 활성 학생 · 2027 기준 grade >= 7) */
export interface GraduationCandidate {
  id: string;
  name: string;
  groupId: string;
  groupLabel: string;
  gradeRaw: string | null;
  gradeLabel: string;
  gradeNumber: number;
}

export interface GraduationMovePreview {
  baseYear: number;
  candidates: GraduationCandidate[];
}

/**
 * [달란트 플리마켓 정산] 미리보기 (읽기 전용 — DB 변경 없음).
 * 현재 연도(기본: KST 올해) 기준 잔여 달란트 = 출석 달란트(그 해 present 횟수) + 추가 달란트(talent_logs 합계).
 * 대상은 정규반 A~E 활성 학생 중 잔액이 0보다 큰 학생만 — G(방문)·N(신규) 반은 달란트·정산 대상에서 제외
 * (정규반으로 이동하면 first_visit_date 이후 출석 기록이 자동으로 달란트에 반영돼요).
 */
export async function computeMarketSettlementPreview(
  year?: number
): Promise<MarketSettlementPreview> {
  const targetYear = year ?? getKstYear();
  const logDate = getKstToday();
  const reason = `${logDate} 플리마켓 전액 사용(정산)`;
  const empty: MarketSettlementPreview = {
    year: targetYear,
    logDate,
    reason,
    targets: [],
    totalTalent: 0,
  };
  if (!isSupabaseConfigured()) return empty;

  const supabase = getSupabase();
  const [stuRes, records] = await Promise.all([
    supabase
      .from("students")
      .select("id, group_id, name, grade, first_visit_date, sort_order")
      .eq("active", true)
      .in("group_id", [...REGULAR_GROUP_IDS])
      .order("sort_order"),
    fetchAllAttendanceRows(`${targetYear}-01-01`, `${targetYear}-12-31`),
  ]);
  if (stuRes.error) throw stuRes.error;

  const students = (stuRes.data ?? []) as {
    id: string;
    group_id: string;
    name: string;
    grade: string | null;
    first_visit_date: string | null;
    sort_order: number;
  }[];
  if (students.length === 0) return empty;

  const weeksDesc = Array.from(new Set(records.map((r) => r.week_date))).sort((a, b) =>
    b.localeCompare(a)
  );
  const statusMap: Record<string, Record<string, AttendanceStatus>> = {};
  records.forEach((r) => {
    if (!statusMap[r.student_id]) statusMap[r.student_id] = {};
    statusMap[r.student_id][r.week_date] = r.status as AttendanceStatus;
  });

  const { logs } = await fetchTalentLogs(
    students.map((s) => s.id),
    targetYear
  );
  const extraByStudent: Record<string, number> = {};
  logs.forEach((log) => {
    extraByStudent[log.studentId] = (extraByStudent[log.studentId] ?? 0) + log.amount;
  });

  const targets: SettlementTarget[] = [];
  for (const s of students) {
    const stat = computeStudentStat(weeksDesc, statusMap[s.id], s.first_visit_date ?? null);
    const attendanceTalent = stat.presentCount;
    const extraTalent = extraByStudent[s.id] ?? 0;
    const balance = attendanceTalent + extraTalent;
    if (balance > 0) {
      targets.push({
        id: s.id,
        name: formatStudentDisplayName(s.name),
        groupId: s.group_id,
        groupLabel: groupShortLabel(s.group_id),
        gradeLabel: koreanGradeLabelForYear(s.grade, targetYear) || s.grade || "-",
        attendanceTalent,
        extraTalent,
        balance,
      });
    }
  }

  targets.sort(
    (a, b) =>
      groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId) ||
      a.name.localeCompare(b.name, "ko")
  );

  return {
    year: targetYear,
    logDate,
    reason,
    targets,
    totalTalent: targets.reduce((sum, t) => sum + t.balance, 0),
  };
}

/**
 * [7학년 이상 → 졸업반(H) 일괄 이동] 미리보기 (읽기 전용).
 * 정규 반 A~E 활성 학생 중 2027학년도 기준(DB students.grade) grade >= 7인 학생.
 */
export async function computeGraduationMovePreview(): Promise<GraduationMovePreview> {
  if (!isSupabaseConfigured()) {
    return { baseYear: BASE_GRADE_YEAR, candidates: [] };
  }
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, group_id, name, grade, sort_order")
    .eq("active", true)
    .in("group_id", ["A", "B", "C", "D", "E"])
    .order("sort_order");
  if (error) throw error;

  const rows = (data ?? []) as {
    id: string;
    group_id: string;
    name: string;
    grade: string | null;
    sort_order: number;
  }[];
  const candidates: GraduationCandidate[] = rows
    .map((r) => ({ ...r, gnum: gradeNumber(r.grade) }))
    .filter((r) => r.gnum !== null && r.gnum >= 7)
    .sort(
      (a, b) =>
        groupOrderIndex(a.group_id) - groupOrderIndex(b.group_id) ||
        a.sort_order - b.sort_order
    )
    .map((r) => ({
      id: r.id,
      name: formatStudentDisplayName(r.name),
      groupId: r.group_id,
      groupLabel: groupShortLabel(r.group_id),
      gradeRaw: r.grade,
      gradeLabel: koreanGradeLabel(r.grade) || r.grade || "-",
      gradeNumber: r.gnum as number,
    }));

  return { baseYear: BASE_GRADE_YEAR, candidates };
}
