const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function toDateStr(d: Date): string {
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Returns the Sunday (week key) for a given date as YYYY-MM-DD, based on Korea time */
export function getSundayDate(date = new Date()): string {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  kst.setUTCDate(kst.getUTCDate() - kst.getUTCDay());
  return toDateStr(kst);
}

const KO_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function formatWeekLabel(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${KO_WEEKDAYS[d.getDay()]})`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. (${KO_WEEKDAYS[d.getDay()]})`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency: "KRW",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function shiftWeek(dateStr: string, weeks: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setDate(d.getDate() + weeks * 7);
  return toDateStr(d);
}

/** 한국 시간 기준 오늘 날짜 (YYYY-MM-DD) */
export function getKstToday(date = new Date()): string {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  return toDateStr(kst);
}

/** 한국 시간 기준 올해 (연도) */
export function getKstYear(date = new Date()): number {
  return new Date(date.getTime() + KST_OFFSET_MS).getUTCFullYear();
}

/** "?year=2027" 쿼리 값을 연도로 검증한다. 4자리 숫자(2000~2100)가 아니면 fallback */
export function parseYearParam(
  value: string | string[] | undefined,
  fallback: number
): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d{4}$/.test(raw)) return fallback;
  const year = Number(raw);
  return year >= 2000 && year <= 2100 ? year : fallback;
}

/** "YYYY-MM-DD" 에 N일 더한 날짜 (예: addDays("2026-12-27", 14) → "2027-01-10") */
export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return toDateStr(d);
}

/** "2026-10-18" → "10/18" (다른 해면 "2025.10.18") */
export function formatMonthDay(dateStr: string, currentYear = getKstYear()): string {
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return Number(y) === currentYear ? `${Number(m)}/${Number(d)}` : `${y}.${Number(m)}.${Number(d)}`;
}
