import * as XLSX from "xlsx";
import { formatRate } from "./attendance";
import { getKstToday } from "./dates";
import { groupTeacherLabel } from "./groups";
import {
  buildAcademicGroupSummary,
  buildGradeSummary,
  buildRateGroupSummary,
  filterForAverage,
  isIncludedInAcademicReport,
  offeringAverages,
  sortByGrade,
  sortByGroup,
  sortByRateDesc,
  type ReportData,
  type ReportStudentRow,
} from "./report";
import { formatVisitInfoText } from "./visitors";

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

/** 시트 1: 학년별 정리 */
function buildGradeSheet(data: ReportData): XLSX.WorkSheet {
  const rows = sortByGrade(data.students.filter(isIncludedInAcademicReport));
  const summary = buildGradeSummary(data.students);

  const aoa: Cell[][] = [
    [`EM 어린이부서 학년별 정리 (1~6학년) — 데이터 기준일 ${data.generatedAt}`],
    [
      `총 ${rows.length}명 · 정규 A~E + 방문 G · 단기·1회 방문 제외 · Grade 7·Alumni·Teachers·New 제외 · 출석률 = 첫 방문일 이후 기록 주수 기준 · 달란트 = 출석 달란트 + 추가 달란트`,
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

/** 시트 2: 담임별 정리 */
function buildGroupSheet(data: ReportData): XLSX.WorkSheet {
  const rows = sortByGroup(data.students.filter(isIncludedInAcademicReport));
  const summary = buildAcademicGroupSummary(data.students);

  const aoa: Cell[][] = [
    [`EM 어린이부서 담임별 정리 (1~6학년) — 데이터 기준일 ${data.generatedAt}`],
    [
      `총 ${rows.length}명 · 반별(A~E + G 방문) → 학년 → 이름 순 · 단기·1회 방문 제외 · 출석률 = 첫 방문일 이후 기록 주수 기준`,
    ],
    [],
    ["반/담임", "학년", "이름", "첫 방문일", "출석률", "달란트"],
    ...rows.map((r) => [
      groupTeacherLabel(r.groupId, r.teacher),
      r.gradeLabel,
      r.displayName,
      r.firstVisitDate ?? "-",
      rateWithCount(r),
      r.totalTalent,
    ]),
    [],
    ["반별 요약"],
    ["반/담임", "인원", "평균 출석률", "달란트 합계"],
    ...summary.map((g) => [
      g.teacher ? `${g.short} / ${g.teacher}` : g.short,
      g.count,
      g.avgPct === null ? "-" : `${g.avgPct}%`,
      g.totalTalent,
    ]),
  ];

  return makeSheet(aoa, [28, 10, 18, 13, 14, 10], [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
  ]);
}

/** 시트 3: 출석률 */
function buildRateSheet(data: ReportData): XLSX.WorkSheet {
  const rows = sortByRateDesc(data.students);
  // 그룹별 평균 출석률은 단기 방문·1회 체험을 뺀 목록으로 계산 (화면 기본값과 동일)
  const summary = buildRateGroupSummary(filterForAverage(data.students));
  const today = data.generatedAt;

  const aoa: Cell[][] = [
    [`EM 어린이부서 출석률 (${data.year}년 · 활성 학생 ${rows.length}명) — 데이터 기준일 ${data.generatedAt}`],
    [
      `출석률 = 출석 ÷ 분모(첫 방문일 이후 기록 주수, ${data.year}년 기록 주수 ${data.weeks.length}주) · 분모 0주는 '-' · 출석 달란트 = 출석 1회 × 1 · 총 달란트 = 출석 달란트 + 추가 달란트 · 비고 = 방문 배지 + 메모 · 그룹별 평균은 단기·1회 방문 제외`,
    ],
    [],
    [
      "순위",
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
    [],
    ["그룹별 평균 출석률 (단기·1회 방문 제외)"],
    ["반/담임", "인원", "평균 출석률"],
    ...summary.map((g) => [
      g.teacher ? `${g.short} / ${g.teacher}` : g.short,
      g.count,
      g.avgPct === null ? "-" : `${g.avgPct}%`,
    ]),
  ];

  return makeSheet(
    aoa,
    [6, 16, 28, 10, 13, 7, 7, 8, 9, 8, 11, 11, 11, 32],
    [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } },
    ]
  );
}

/** 시트 4: 헌금 집계 */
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

export function buildReportWorkbook(data: ReportData): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildGradeSheet(data), "학년별 정리");
  XLSX.utils.book_append_sheet(wb, buildGroupSheet(data), "담임별 정리");
  XLSX.utils.book_append_sheet(wb, buildRateSheet(data), "출석률");
  XLSX.utils.book_append_sheet(wb, buildOfferingSheet(data), "헌금 집계");
  return wb;
}

/** 브라우저에서 실시간 데이터로 4개 시트 .xlsx 파일을 만들어 내려받아요 */
export async function downloadReportWorkbook(data: ReportData): Promise<void> {
  const wb = buildReportWorkbook(data);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `EM_어린이부서_리포트_${getKstToday()}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
