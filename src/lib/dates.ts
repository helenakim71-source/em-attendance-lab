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

// 날짜 문자열(YYYY-MM-DD)은 서버(UTC)·브라우저(KST) 어느 쪽에서도 같은 날짜로 다루도록 UTC 정오 기준으로 파싱해요.
export function formatWeekLabel(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${KO_WEEKDAYS[d.getUTCDay()]})`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getUTCFullYear()}. ${d.getUTCMonth() + 1}. ${d.getUTCDate()}. (${KO_WEEKDAYS[d.getUTCDay()]})`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency: "KRW",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function shiftWeek(dateStr: string, weeks: number): string {
  const d = new Date(dateStr + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + weeks * 7);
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

/** "?week=YYYY-MM-DD" 쿼리 값이 실제 달력 날짜면 그대로, 비었거나 깨진 값이면 fallback(기본 이번 주일) */
export function parseWeekParam(
  value: string | string[] | undefined,
  fallback: string
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return fallback;
  const text = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return fallback;
  const d = new Date(`${text}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== text) return fallback;
  return text;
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
