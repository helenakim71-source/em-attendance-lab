import ExcelJS from "exceljs";
import type { Cell, CellValue, Worksheet } from "exceljs";
import { groupOrderIndex, groupShortLabel } from "./groups";
import type { ReportData, ReportStudentRow } from "./report";
import { getVisitBadge } from "./visitors";

/**
 * EM 어린이부서 리포트 엑셀(.xlsx) — 2시트 구조.
 *  - 시트 1 '명단' : 제목 + 요약(수식) + AutoFilter가 걸린 하나의 큰 표 (정규 A~E + 방문 G 통합)
 *  - 시트 2 '헌금' : 주일별 헌금 (날짜 | 금액 | 메모) + 합계 수식
 *
 * 서식 규칙(영구): 흰 배경(#FFFFFF) · 검정 글씨(#000000) · 기본 홑겹 검정 테두리(thin #000000)만 사용.
 * 컬러 채우기·화려한 테두리 금지. 자동 수식 결과값만 파란색 글씨(#1D4ED8).
 */

const FONT_NAME = "맑은 고딕";
const BLACK = "FF000000";
const WHITE = "FFFFFFFF";
const FORMULA_BLUE = "FF1D4ED8";
const THIN = { style: "thin" as const, color: { argb: BLACK } };
const BOX = { top: THIN, left: THIN, bottom: THIN, right: THIN };

type Align = "left" | "center" | "right";

interface CellStyle {
  bold?: boolean;
  size?: number;
  /** 글씨 색 (기본 검정 #000000, 수식 결과값만 #1D4ED8) */
  color?: string;
  align?: Align;
  numFmt?: string;
  /** false면 테두리 없음 (제목 줄) */
  box?: boolean;
}

function styleCell(cell: Cell, opts: CellStyle = {}) {
  cell.font = {
    name: FONT_NAME,
    size: opts.size ?? 10,
    bold: opts.bold ?? false,
    color: { argb: opts.color ?? BLACK },
  };
  if (opts.box !== false) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: WHITE } };
    cell.border = { ...BOX };
  }
  if (opts.align) cell.alignment = { horizontal: opts.align, vertical: "middle" };
  if (opts.numFmt) cell.numFmt = opts.numFmt;
}

/** 병합 블록 하나(라벨/수식 값)를 같은 서식으로 채워요. 병합 칸 전체에 테두리가 그려지도록 각 칸을 먼저 스타일링해요. */
function writeBlock(
  ws: Worksheet,
  row: number,
  colFrom: number,
  colTo: number,
  value: CellValue,
  opts: CellStyle
) {
  for (let c = colFrom; c <= colTo; c++) styleCell(ws.getCell(row, c), opts);
  ws.getCell(row, colFrom).value = value;
  if (colTo > colFrom) ws.mergeCells(row, colFrom, row, colTo);
}

/** 한글(전각)은 2칸, 영문·숫자는 1칸으로 세는 엑셀 열 너비용 글자 폭 */
function textUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    const wide =
      code >= 0x1100 &&
      (code <= 0x115f ||
        (code >= 0x2e80 && code <= 0xa4cf) ||
        (code >= 0xac00 && code <= 0xd7a3) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0xfe30 && code <= 0xfe6f) ||
        (code >= 0xff00 && code <= 0xff60) ||
        (code >= 0xffe0 && code <= 0xffe6));
    units += wide ? 2 : 1;
  }
  return units;
}

function formatWonForWidth(value: number): string {
  return value.toLocaleString("en-US");
}

// ───────────────────────── 시트 1: 명단 ─────────────────────────

const ROSTER_HEADERS = [
  "구분",
  "반",
  "담임",
  "학년",
  "이름",
  "방문유형",
  "첫 방문일",
  "출석",
  "주수",
  "출석률",
  "달란트",
  "연락처",
  "생년월일",
  "메모",
] as const;

const ROSTER_ALIGN: Align[] = [
  "center",
  "center",
  "center",
  "center",
  "left",
  "center",
  "center",
  "right",
  "right",
  "right",
  "right",
  "left",
  "center",
  "left",
];

const ROSTER_MIN_WIDTHS = [8, 12, 10, 10, 18, 14, 12, 7, 7, 9, 9, 20, 12, 30];

const ROSTER_TITLE_ROW = 1;
const ROSTER_SUMMARY_LABEL_ROW = 2;
const ROSTER_SUMMARY_VALUE_ROW = 3;
const ROSTER_HEADER_ROW = 5;
const ROSTER_FIRST_DATA_ROW = 6;

export interface RosterExportRow {
  /** "정규"(A~E) | "방문"(G·N) */
  kind: "정규" | "방문";
  groupId: string;
  groupLabel: string;
  teacher: string;
  grade: string;
  name: string;
  visitType: string;
  firstVisit: string;
  present: number;
  /** 출석률 분모(주) */
  weeks: number;
  talent: number;
  contact: string;
  dob: string;
  note: string;
}

function sortForExport(rows: ReportStudentRow[]): ReportStudentRow[] {
  return [...rows].sort(
    (a, b) =>
      groupOrderIndex(a.groupId) - groupOrderIndex(b.groupId) ||
      a.displayName.localeCompare(b.displayName, "ko")
  );
}

function toExportRow(
  r: ReportStudentRow,
  kind: "정규" | "방문",
  today: string
): RosterExportRow {
  const badge = getVisitBadge(r.visitType, r.visitEndDate, today)?.label;
  return {
    kind,
    groupId: r.groupId,
    groupLabel: groupShortLabel(r.groupId),
    teacher: r.teacher?.trim() || "-",
    grade: r.gradeLabel || "-",
    name: r.displayName,
    visitType: badge ?? (r.groupId === "G" ? "방문" : "-"),
    firstVisit: r.firstVisitDate ?? "-",
    present: r.presentCount,
    weeks: r.eligibleWeeks,
    talent: kind === "정규" ? r.totalTalent : 0,
    contact: r.contactInfo?.trim() || "-",
    dob: r.dob ?? "-",
    note: r.note?.trim() || "-",
  };
}

/** 명단 시트 데이터 — 정규 A~E(반 순 → 이름 순) 뒤에 방문 G·N(반 순 → 이름 순) */
export function buildRosterExportRows(data: ReportData): RosterExportRow[] {
  return [
    ...sortForExport(data.students).map((r) => toExportRow(r, "정규", data.generatedAt)),
    ...sortForExport(data.visitorStudents).map((r) => toExportRow(r, "방문", data.generatedAt)),
  ];
}

function buildRosterSheet(wb: ExcelJS.Workbook, data: ReportData): Worksheet {
  const rows = buildRosterExportRows(data);
  const colCount = ROSTER_HEADERS.length;
  const ws = wb.addWorksheet("명단", {
    views: [
      {
        state: "frozen",
        ySplit: ROSTER_HEADER_ROW,
        topLeftCell: `A${ROSTER_FIRST_DATA_ROW}`,
      },
    ],
  });

  // 1행: 제목
  ws.getCell(ROSTER_TITLE_ROW, 1).value = `EM 어린이부서 ${data.year}년 명단 (정규 A~E · 방문 G 통합) — 데이터 기준일 ${data.generatedAt}`;
  ws.getCell(ROSTER_TITLE_ROW, 1).font = {
    name: FONT_NAME,
    size: 14,
    bold: true,
    color: { argb: BLACK },
  };
  ws.getCell(ROSTER_TITLE_ROW, 1).alignment = { horizontal: "left", vertical: "middle" };
  ws.mergeCells(ROSTER_TITLE_ROW, 1, ROSTER_TITLE_ROW, colCount);
  ws.getRow(ROSTER_TITLE_ROW).height = 26;

  // 2~3행: 요약 (수식 결과값은 파란색 #1D4ED8) — 통계는 구분="정규"만 계산
  const lastDataRow = ROSTER_FIRST_DATA_ROW + rows.length - 1;
  const rangeLast = Math.max(lastDataRow, ROSTER_FIRST_DATA_ROW);
  const colA = `$A$${ROSTER_FIRST_DATA_ROW}:$A$${rangeLast}`;
  const colI = `$I$${ROSTER_FIRST_DATA_ROW}:$I$${rangeLast}`;
  const colJ = `$J$${ROSTER_FIRST_DATA_ROW}:$J$${rangeLast}`;
  const colK = `$K$${ROSTER_FIRST_DATA_ROW}:$K$${rangeLast}`;

  const regularCount = rows.filter((r) => r.kind === "정규").length;
  const visitorCount = rows.filter((r) => r.kind === "방문").length;
  const regularWithWeeks = rows.filter((r) => r.kind === "정규" && r.weeks > 0);
  const avgRate =
    regularWithWeeks.length > 0
      ? regularWithWeeks.reduce((sum, r) => sum + r.present / r.weeks, 0) /
        regularWithWeeks.length
      : "";
  const regularTalentSum = rows
    .filter((r) => r.kind === "정규")
    .reduce((sum, r) => sum + r.talent, 0);

  const labelStyle: CellStyle = { bold: true, align: "center" };
  const valueStyle: CellStyle = { bold: true, color: FORMULA_BLUE, align: "center" };

  writeBlock(ws, ROSTER_SUMMARY_LABEL_ROW, 1, 2, "정규 인원", labelStyle);
  writeBlock(
    ws,
    ROSTER_SUMMARY_VALUE_ROW,
    1,
    2,
    { formula: `COUNTIF(${colA},"정규")`, result: regularCount },
    { ...valueStyle, numFmt: "0" }
  );

  writeBlock(ws, ROSTER_SUMMARY_LABEL_ROW, 3, 4, "정규 평균 출석률", labelStyle);
  writeBlock(
    ws,
    ROSTER_SUMMARY_VALUE_ROW,
    3,
    4,
    {
      formula: `IFERROR(AVERAGEIFS(${colJ},${colA},"정규",${colI},">0"),"")`,
      result: avgRate,
    },
    { ...valueStyle, numFmt: "0.0%" }
  );

  writeBlock(ws, ROSTER_SUMMARY_LABEL_ROW, 5, 6, "방문/단기 인원", labelStyle);
  writeBlock(
    ws,
    ROSTER_SUMMARY_VALUE_ROW,
    5,
    6,
    { formula: `COUNTIF(${colA},"방문")`, result: visitorCount },
    { ...valueStyle, numFmt: "0" }
  );

  writeBlock(ws, ROSTER_SUMMARY_LABEL_ROW, 7, 10, "정규 달란트 합계", labelStyle);
  writeBlock(
    ws,
    ROSTER_SUMMARY_VALUE_ROW,
    7,
    10,
    { formula: `SUMIFS(${colK},${colA},"정규")`, result: regularTalentSum },
    { ...valueStyle, numFmt: "#,##0" }
  );

  // 5행: 헤더
  ROSTER_HEADERS.forEach((header, idx) => {
    const cell = ws.getCell(ROSTER_HEADER_ROW, idx + 1);
    cell.value = header;
    styleCell(cell, { bold: true, align: "center" });
  });

  // 6행~: 데이터 (출석률 J열은 수식)
  rows.forEach((row, idx) => {
    const r = ROSTER_FIRST_DATA_ROW + idx;
    const cells: (string | number | null)[] = [
      row.kind,
      row.groupLabel,
      row.teacher,
      row.grade,
      row.name,
      row.visitType,
      row.firstVisit,
      row.present,
      row.weeks,
      null,
      row.talent,
      row.contact,
      row.dob,
      row.note,
    ];
    for (let c = 1; c <= colCount; c++) {
      if (c === 10) continue;
      const value = cells[c - 1];
      if (value === null || value === undefined) continue;
      const cell = ws.getCell(r, c);
      cell.value = value;
      styleCell(cell, {
        align: ROSTER_ALIGN[c - 1],
        numFmt: c === 11 ? "#,##0" : c === 8 || c === 9 ? "0" : undefined,
      });
    }
    const rate = ws.getCell(r, 10);
    rate.value = {
      formula: `IF(I${r}>0,H${r}/I${r},"")`,
      result: row.weeks > 0 ? row.present / row.weeks : "",
    };
    styleCell(rate, { align: "right", numFmt: "0%", color: FORMULA_BLUE });
  });

  // AutoFilter — 헤더 행부터 표 끝까지 (하나의 큰 표)
  ws.autoFilter = {
    from: { row: ROSTER_HEADER_ROW, column: 1 },
    to: { row: Math.max(lastDataRow, ROSTER_HEADER_ROW), column: colCount },
  };

  // 열 너비 자동 조정 (###·잘림 0건)
  const units = ROSTER_HEADERS.map((h) => textUnits(h));
  const bump = (c: number, text: string) => {
    units[c] = Math.max(units[c], textUnits(text));
  };
  for (const row of rows) {
    bump(0, row.kind);
    bump(1, row.groupLabel);
    bump(2, row.teacher);
    bump(3, row.grade);
    bump(4, row.name);
    bump(5, row.visitType);
    bump(6, row.firstVisit);
    bump(7, String(row.present));
    bump(8, String(row.weeks));
    bump(9, "100%");
    bump(10, formatWonForWidth(row.talent));
    bump(11, row.contact);
    bump(12, row.dob);
    bump(13, row.note);
  }
  for (let c = 0; c < colCount; c++) {
    const width = Math.min(Math.max(units[c] + 3.5, ROSTER_MIN_WIDTHS[c]), 90);
    ws.getColumn(c + 1).width = width;
  }

  return ws;
}

// ───────────────────────── 시트 2: 헌금 ─────────────────────────

const OFFERING_HEADERS = ["날짜", "금액", "메모"] as const;
const OFFERING_TITLE_ROW = 1;
const OFFERING_HEADER_ROW = 3;
const OFFERING_FIRST_DATA_ROW = 4;

function buildOfferingSheet(wb: ExcelJS.Workbook, data: ReportData): Worksheet {
  const ws = wb.addWorksheet("헌금");
  const offering = data.offering;
  const records = offering.weeks.filter(
    (w): w is typeof w & { offering: number } => w.offering !== null
  );

  // 1행: 제목
  ws.getCell(OFFERING_TITLE_ROW, 1).value = `EM 어린이부서 ${data.year}년 헌금 (주일별) — 데이터 기준일 ${data.generatedAt}`;
  ws.getCell(OFFERING_TITLE_ROW, 1).font = {
    name: FONT_NAME,
    size: 14,
    bold: true,
    color: { argb: BLACK },
  };
  ws.getCell(OFFERING_TITLE_ROW, 1).alignment = { horizontal: "left", vertical: "middle" };
  ws.mergeCells(OFFERING_TITLE_ROW, 1, OFFERING_TITLE_ROW, 3);
  ws.getRow(OFFERING_TITLE_ROW).height = 26;

  // 3행: 헤더
  OFFERING_HEADERS.forEach((header, idx) => {
    const cell = ws.getCell(OFFERING_HEADER_ROW, idx + 1);
    cell.value = header;
    styleCell(cell, { bold: true, align: "center" });
  });

  const units = OFFERING_HEADERS.map((h) => textUnits(h));

  if (records.length === 0) {
    // 기록이 없는 해 — 빈 표 안내 줄 하나 (합계 수식은 그대로 =SUM(B4:B4) → 0)
    writeBlock(
      ws,
      OFFERING_FIRST_DATA_ROW,
      1,
      3,
      `${data.year}년 헌금 기록 없음`,
      { align: "center" }
    );
    const totalRow = OFFERING_FIRST_DATA_ROW + 1;
    const label = ws.getCell(totalRow, 1);
    label.value = "합계";
    styleCell(label, { bold: true, align: "center" });
    const total = ws.getCell(totalRow, 2);
    total.value = {
      formula: `SUM(B${OFFERING_FIRST_DATA_ROW}:B${totalRow - 1})`,
      result: 0,
    };
    styleCell(total, { bold: true, color: FORMULA_BLUE, align: "right", numFmt: "#,##0" });
    styleCell(ws.getCell(totalRow, 3), { align: "left" });
  } else {
    records.forEach((w, idx) => {
      const r = OFFERING_FIRST_DATA_ROW + idx;
      const dateCell = ws.getCell(r, 1);
      dateCell.value = w.weekDate;
      styleCell(dateCell, { align: "center" });

      const amountCell = ws.getCell(r, 2);
      amountCell.value = w.offering;
      styleCell(amountCell, { align: "right", numFmt: "#,##0" });

      const noteText = w.note?.trim() || "-";
      const noteCell = ws.getCell(r, 3);
      noteCell.value = noteText;
      styleCell(noteCell, { align: "left" });

      units[0] = Math.max(units[0], textUnits(w.weekDate));
      units[1] = Math.max(units[1], textUnits(formatWonForWidth(w.offering)));
      units[2] = Math.max(units[2], textUnits(noteText));
    });

    const lastDataRow = OFFERING_FIRST_DATA_ROW + records.length - 1;
    const totalRow = lastDataRow + 1;
    const label = ws.getCell(totalRow, 1);
    label.value = "합계";
    styleCell(label, { bold: true, align: "center" });

    const totalSum = records.reduce((sum, w) => sum + w.offering, 0);
    const total = ws.getCell(totalRow, 2);
    total.value = {
      formula: `SUM(B${OFFERING_FIRST_DATA_ROW}:B${lastDataRow})`,
      result: totalSum,
    };
    styleCell(total, { bold: true, color: FORMULA_BLUE, align: "right", numFmt: "#,##0" });
    styleCell(ws.getCell(totalRow, 3), { align: "left" });
  }

  const minWidths = [12, 14, 30];
  for (let c = 0; c < 3; c++) {
    ws.getColumn(c + 1).width = Math.min(Math.max(units[c] + 3.5, minWidths[c]), 90);
  }

  return ws;
}

export async function buildReportWorkbook(data: ReportData): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EM 어린이부서";
  wb.created = new Date();
  buildRosterSheet(wb, data);
  buildOfferingSheet(wb, data);
  return wb;
}

/** 브라우저에서 실시간 데이터로 2시트(명단·헌금) .xlsx 파일을 만들어 내려받아요 */
export async function downloadReportWorkbook(data: ReportData): Promise<void> {
  const wb = await buildReportWorkbook(data);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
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
