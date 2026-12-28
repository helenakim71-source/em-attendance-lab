import * as XLSX from "xlsx";
import { formatRate } from "./attendance";
import { groupOrderIndex, groupTeacherLabel, groupShortLabel, isRegularGroup } from "./groups";
import {
  buildGradeSummary,
  buildGroupSummary,
  buildRegularRateOverall,
  isIncludedInAcademicReport,
  offeringAverages,
  sortByGrade,
  type ReportData,
  type ReportStudentRow,
} from "./report";
import { formatVisitInfoText, getVisitBadge } from "./visitors";

type Cell = string | number;

function rateWithCount(row: ReportStudentRow): string {
  return `${formatRate(row.percentage)} (${row.presentCount}/${row.eligibleWeeks})`;
}

function makeSheet(
  aoa: Cell[][],
  widths: number[],
  merges: XLSX.Range[] = [],
  numberFormats = false
): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = widths.map((wch) => ({ wch }));
  if (merges.length > 0) ws["!merges"] = merges;
  if (numberFormats) {
    for (let r = 0; r < aoa.length; r++) {
      for (let c = 0; c < aoa[r].length; c++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })] as
          | (XLSX.CellObject & { z?: string })
          | undefined;
        if (cell && cell.t === "n" && typeof cell.v === "number") {
          if (Math.abs(cell.v) >= 1000) cell.z = "#,##0";
          else if (Number.isInteger(cell.v)) cell.z = "0";
          else cell.z = "0.0";
        }
      }
    }
  }
  return ws;
}

/**
 * 시트 1: 반별 요약 — 정규 반 A~E만 (G 방문·H Alumni·N 신규 제외).
 * A~E반 담임·인원·평균 출석률·달란트 합계 + 반별 명단.
 * 해당 연도 인원이 0명인 반(예: 2027년 B반)은 자동 숨김.
 */
function buildGroupSummarySheet(data: ReportData): XLSX.WorkSheet {
  const allSummary = buildGroupSummary(data.students, data.groupTeachers, data.year);
  const summary = allSummary.filter((g) => g.count > 0);
  const overall = buildRegularRateOverall(data.students);
  const regularStudents = data.students.filter((s) => isRegularGroup(s.groupId));
  const roster = [...regularStudents].sort(
    (a, b) =>
      groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId) ||
      a.displayName.localeCompare(b.displayName, "ko")
  );

  const rosterSectionRow = 7 + summary.length;

  const aoa: Cell[][] = [
    [`EM 어린이부서 반별 요약 (${data.year}년 · 정규 반 A~E) — 데이터 기준일 ${data.generatedAt}`],
    [
      `정규 반 A~E만 집계 · 0명인 반은 자동 숨김 · G반(방문)·H반(Alumni)·N반(신규) 제외 · ${data.year}년 반 편성은 ${data.rosterBasis === "snapshot" ? "그 해 마지막 출석 기록(group_id)" : "현재 students.group_id"} 기준 · 담임은 연도별 담임 기록(중도 변경 포함) 우선, 없으면 현재 담임 · 출석률 = 첫 방문일 이후 기록 주수 기준 · 단기·1회 방문은 평균 제외 · 달란트 = 출석 달란트 + 추가 달란트 · 학년은 2027 기준 DB 값을 ${data.year}년 기준으로 보정`,
    ],
    [],
    ["1. 반별 요약"],
    ["반", "담임", "인원", "평균 출석률", "달란트 합계"],
    ...summary.map((g) => [
      g.label,
      g.teacher ?? "-",
      g.count,
      g.avgPct === null ? "-" : `${g.avgPct}%`,
      g.totalTalent,
    ]),
    [
      "전체 (정규 A~E)",
      "",
      overall.count,
      overall.avgPct === null ? "-" : `${overall.avgPct}%`,
      summary.reduce((sum, g) => sum + g.totalTalent, 0),
    ],
    [],
    ["2. 반별 명단 (정규 반 A~E)"],
    ["반/담임", "이름", "학년", "첫 방문일", "출석률", "달란트"],
    ...roster.map((r) => [
      groupTeacherLabel(r.groupId, r.teacher),
      r.displayName,
      r.gradeLabel || "-",
      r.firstVisitDate ?? "-",
      rateWithCount(r),
      r.totalTalent,
    ]),
  ];

  return makeSheet(
    aoa,
    [16, 12, 10, 12, 12, 10],
    [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
      { s: { r: 3, c: 0 }, e: { r: 3, c: 5 } },
      { s: { r: rosterSectionRow, c: 0 }, e: { r: rosterSectionRow, c: 5 } },
    ],
    true
  );
}

/** 시트 2: 학년별 정리 — 정규 반 A~E의 1~6학년만 (G 제외) */
function buildGradeSheet(data: ReportData): XLSX.WorkSheet {
  const rows = sortByGrade(data.students.filter(isIncludedInAcademicReport));
  const summary = buildGradeSummary(data.students);

  const aoa: Cell[][] = [
    [`EM 어린이부서 학년별 정리 (${data.year}년 · 1~6학년 · 정규 A~E) — 데이터 기준일 ${data.generatedAt}`],
    [
      `정규 반 A~E만 집계 · G반(방문)·H반(Alumni)·N반(신규) 제외 · 단기·1회 방문 제외 · 총 ${rows.length}명 · 학년은 2027 기준 DB 값을 ${data.year}년 기준으로 보정 · 출석률 = 첫 방문일 이후 기록 주수 기준 · 달란트 = 출석 달란트 + 추가 달란트`,
    ],
    [],
    ["학년", "이름", "반/담임", "첫 방문일", "출석률", "달란트"],
    ...rows.map((r) => [
      r.gradeLabel,
      r.displayName,
      groupTeacherLabel(r.groupId, r.teacher),
      r.firstVisitDate ?? "-",
      rateWithCount(r),
      r.totalTalent,
    ]),
    [],
    ["학년별 요약"],
    ["학년", "인원", "평균 출석률", "달란트 합계"],
    ...summary.map((g) => [
      g.label,
      g.count,
      g.avgPct === null ? "-" : `${g.avgPct}%`,
      g.totalTalent,
    ]),
  ];

  return makeSheet(aoa, [10, 18, 28, 13, 14, 10], [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
  ]);
}

/** 시트 3: 학생별 출석률 — 정규 반 A~E만 */
function buildGroupRateSheet(data: ReportData): XLSX.WorkSheet {
  const regularStudents = data.students.filter((s) => isRegularGroup(s.groupId));
  // 부서 전체 평균은 단기 방문·1회 체험을 뺀 목록으로 계산 (화면 기본값과 동일)
  const overall = buildRegularRateOverall(regularStudents);
  // 반 순서 → 이름 순
  const rows = [...regularStudents].sort(
    (a, b) =>
      groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId) ||
      a.displayName.localeCompare(b.displayName, "ko")
  );
  const today = data.generatedAt;

  const aoa: Cell[][] = [
    [`EM 어린이부서 학생별 출석률 (${data.year}년 · 정규 반 A~E) — 데이터 기준일 ${data.generatedAt}`],
    [
      `정규 반 A~E만 집계 · G반(방문·단기·1회)·H반(Alumni)·N반(신규) 제외 · 부서 전체 평균은 단기·1회 방문 제외 · 출석률 = 출석 ÷ 분모(첫 방문일 이후 기록 주수, ${data.year}년 기록 주수 ${data.weeks.length}주) · 분모 0주는 '-' · 달란트 = 출석 달란트 + 추가 달란트 · 학년은 2027 기준 DB 값을 ${data.year}년 기준으로 보정 · 비고 = 방문 배지 + 메모`,
    ],
    [],
    ["1. 부서 전체 평균"],
    ["구분", "인원", "평균 출석률"],
    ["부서 전체 평균", overall.count, overall.avgPct === null ? "-" : `${overall.avgPct}%`],
    [],
    ["2. 학생별 출석률 (정규 반 A~E)"],
    [
      "번호",
      "이름",
      "반/담임",
      "학년",
      "첫 방문일",
      "출석",
      "결석",
      "기록 없음",
      "출석률",
      "분모(주)",
      "출석 달란트",
      "추가 달란트",
      "총 달란트",
      "비고",
    ],
    ...rows.map((r, i) => [
      i + 1,
      r.displayName,
      groupTeacherLabel(r.groupId, r.teacher),
      r.gradeLabel || "-",
      r.firstVisitDate ?? "-",
      r.presentCount,
      r.absentCount,
      r.noRecordCount,
      r.percentage === null ? "-" : `${r.percentage}%`,
      r.eligibleWeeks,
      r.attendanceTalent,
      r.extraTalent,
      r.totalTalent,
      formatVisitInfoText(r.visitType, r.visitEndDate, r.note, today) || "-",
    ]),
  ];

  return makeSheet(
    aoa,
    [6, 16, 28, 10, 13, 7, 7, 8, 9, 8, 11, 11, 11, 32],
    [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } },
    ],
    true
  );
}

/** 시트 4: 헌금 — 기존 유지 */
function buildOfferingSheet(data: ReportData): XLSX.WorkSheet {
  const offering = data.offering;
  const averages = offeringAverages(offering);

  const aoa: Cell[][] = [
    [`EM 어린이부서 헌금·출석 집계 (${data.year}년) — 데이터 기준일 ${data.generatedAt}`],
    [
      `기록 기간 ${offering.rangeStart ?? "-"} ~ ${offering.rangeEnd ?? "-"} · 기록 없는 달은 '기록 없음'(0으로 계산하지 않고 월평균에서 제외) · 주간 평균 출석 = 주일 Total(학생+교사) 평균`,
    ],
    [],
    ["1. 월별 헌금 · 주간 평균 출석"],
    ["월", "주간 평균 출석(명)", "월별 헌금(원)", "헌금 기록 주수", "출석 기록 주수"],
    ...offering.months.map((m) => [
      m.monthLabel,
      m.avgAttendance ?? "기록 없음",
      m.offering ?? "기록 없음",
      m.offering === null ? "기록 없음" : m.offeringWeeks,
      m.attendanceWeeks === 0 ? "기록 없음" : m.attendanceWeeks,
    ]),
    [
      "합계",
      "",
      offering.totalOffering,
      offering.offeringWeekCount,
      offering.attendanceWeekCount,
    ],
    [
      "월평균",
      averages.monthlyAvgAttendance ?? "-",
      offering.offeringMonthAvg ?? "-",
      "—",
      "—",
    ],
    [],
    ["2. 주별 헌금 · 출석 내역"],
    [
      "주차",
      "주일 날짜",
      "학생 출석",
      "학생 정원",
      "교사 출석",
      "교사 정원",
      "총 출석(Total)",
      "헌금(원)",
    ],
    ...offering.weeks.map((w) => [
      w.weekNo,
      w.weekDate,
      w.studentPresent ?? "-",
      w.studentTotal ?? "-",
      w.teacherPresent ?? "-",
      w.teacherTotal ?? "-",
      w.totalPresent ?? "-",
      w.offering ?? "-",
    ]),
    ["헌금 합계", "", "", "", "", "", "", offering.totalOffering],
    [
      "주간 평균",
      "",
      averages.studentAvg ?? "-",
      "—",
      averages.teacherAvg ?? "-",
      "—",
      averages.totalAvg ?? "-",
      "—",
    ],
  ];

  return makeSheet(
    aoa,
    [12, 18, 14, 12, 12, 12, 14, 14],
    [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
    ],
    true
  );
}

/**
 * 시트 5: 방문·단기 참고 — G(방문)·N(신규) 활성 학생 명단.
 * 통계·비율(부서 평균·반별/학년별 요약·학생별 출석률)에서는 제외된 참고용 시트.
 */
function buildVisitorSheet(data: ReportData): XLSX.WorkSheet {
  const rows = [...data.visitorStudents].sort(
    (a, b) =>
      groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId) ||
      a.displayName.localeCompare(b.displayName, "ko")
  );
  const today = data.generatedAt;

  const aoa: Cell[][] = [
    [`EM 어린이부서 방문·단기 참고 명단 (${data.year}년) — 데이터 기준일 ${data.generatedAt}`],
    [
      `G반(방문)·N반(신규) 활성 학생 ${rows.length}명 · 통계·비율·부서 평균·반별/학년별 요약에서 제외(참고용) · Alumni(H) 제외 · G·N 학생은 달란트 카운팅·플리마켓 정산에서도 제외(정규반 등록 시 첫 방문일 이후 출석이 자동 반영) · 출석률 = 첫 방문일 이후 기록 주수 기준`,
    ],
    [],
    ["번호", "이름", "반", "학년", "방문 유형", "첫 방문일", "출석", "출석률", "분모(주)", "달란트", "비고"],
    ...rows.map((r, i) => [
      i + 1,
      r.displayName,
      groupShortLabel(r.groupId),
      r.gradeLabel || "-",
      getVisitBadge(r.visitType, r.visitEndDate, today)?.label ??
        (r.groupId === "G" ? "방문" : "-"),
      r.firstVisitDate ?? "-",
      r.presentCount,
      r.percentage === null ? "-" : `${r.percentage}%`,
      r.eligibleWeeks,
      r.totalTalent,
      r.note?.trim() || "-",
    ]),
    ...(rows.length === 0 ? [["방문·단기 학생 없음"]] : []),
  ];

  return makeSheet(
    aoa,
    [6, 18, 14, 10, 14, 13, 7, 9, 8, 9, 30],
    [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } },
    ],
    true
  );
}

export function buildReportWorkbook(data: ReportData): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildGroupSummarySheet(data), "반별 요약");
  XLSX.utils.book_append_sheet(wb, buildGradeSheet(data), "학년별 정리");
  XLSX.utils.book_append_sheet(wb, buildGroupRateSheet(data), "학생별 출석률");
  XLSX.utils.book_append_sheet(wb, buildOfferingSheet(data), "헌금");
  XLSX.utils.book_append_sheet(wb, buildVisitorSheet(data), "방문·단기 참고");
  return wb;
}

/** 브라우저에서 실시간 데이터로 5개 시트 .xlsx 파일을 만들어 내려받아요 */
export async function downloadReportWorkbook(data: ReportData): Promise<void> {
  const wb = buildReportWorkbook(data);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `EM_어린이부서_리포트_${data.year}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
