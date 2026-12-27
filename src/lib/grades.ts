export const GRADE_OPTIONS: { value: string; label: string }[] = [
  { value: "K", label: "Kinder" },
  { value: "1st", label: "Grade 1" },
  { value: "2nd", label: "Grade 2" },
  { value: "3rd", label: "Grade 3" },
  { value: "4th", label: "Grade 4" },
  { value: "5th", label: "Grade 5" },
  { value: "6th", label: "Grade 6" },
  { value: "7th", label: "Grade 7" },
  { value: "8th", label: "Grade 8" },
  { value: "9th", label: "Grade 9" },
  { value: "10+", label: "Grade 10+" },
];

/** 어떤 형태로 입력된 학년이든 목록의 값(K, 1st ... 9th, 10+)으로 바꿔요. 못 알아보면 null */
export function normalizeGrade(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const text = raw.trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  if (
    lower === "k" ||
    lower.startsWith("kinder") ||
    ["킨더", "유치부", "유치원"].includes(text)
  ) {
    return "K";
  }

  const match = text.match(/(\d{1,2})/);
  if (!match) return null;
  const n = Number(match[1]);
  if (n < 1) return null;
  if (n >= 10) return "10+";
  return GRADE_OPTIONS[n].value;
}

/** 화면에 보여줄 이름 (Kinder, Grade 3 ...). 못 알아보는 값은 그대로 보여줘요 */
export function gradeLabel(raw: string | null | undefined): string {
  if (!raw) return "";
  const value = normalizeGrade(raw);
  const option = GRADE_OPTIONS.find((o) => o.value === value);
  return option ? option.label : raw;
}

/** 한 학년 위의 값. 마지막 단계(Grade 10+)는 위 학년이 없어서 null */
export function nextGradeValue(raw: string | null | undefined): string | null {
  const value = normalizeGrade(raw);
  if (!value) return null;
  const index = GRADE_OPTIONS.findIndex((o) => o.value === value);
  return index >= 0 && index < GRADE_OPTIONS.length - 1
    ? GRADE_OPTIONS[index + 1].value
    : null;
}

/** 학년 숫자 (Kinder=0, 1st=1 ... 9th=9, 10+=10). 못 알아보면 null */
export function gradeNumber(raw: string | null | undefined): number | null {
  const value = normalizeGrade(raw);
  if (!value) return null;
  const index = GRADE_OPTIONS.findIndex((o) => o.value === value);
  return index >= 0 ? index : null;
}

/** DB students.grade는 2027학년도 기준 학년. 연도별 리포트 표시는 이 기준 연도와의 차이로 보정한다 */
export const BASE_GRADE_YEAR = 2027;

/**
 * 보고 있는 연도(year) 기준 학년 숫자 = numericGrade + (year - 2027).
 * K=0, 1st=1 ... 9th=9, 10+=10(원래 값 유지), 취학 전은 음수. 못 알아보면 null.
 */
export function gradeNumberForYear(
  raw: string | null | undefined,
  year: number
): number | null {
  const n = gradeNumber(raw);
  if (n === null) return null;
  // 10+ 는 상한 버킷이라 실제 학년을 알 수 없으므로 보정하지 않고 그대로 둔다
  if (n >= 10) return 10;
  const adjusted = n + (year - BASE_GRADE_YEAR);
  return adjusted >= 10 ? 10 : adjusted;
}

/**
 * 보고 있는 연도 기준 한국어 학년 이름.
 * 2027 기준 그대로 · 2026은 1학년씩 내림 (1st → "Kinder", K → "미취학", 7th → "6학년").
 * 10+ → "10학년 이상" · 못 알아보면 ""
 */
export function koreanGradeLabelForYear(
  raw: string | null | undefined,
  year: number
): string {
  const n = gradeNumberForYear(raw, year);
  if (n === null) return "";
  if (n < 0) return "미취학";
  if (n === 0) return "Kinder";
  if (n >= 10) return "10학년 이상";
  return `${n}학년`;
}

/** 리포트용 한국어 학년 이름: 1st → "1학년", K → "Kinder", 10+ → "10학년+" */
export function koreanGradeLabel(raw: string | null | undefined): string {
  const n = gradeNumber(raw);
  if (n === null) return "";
  if (n === 0) return "Kinder";
  if (n >= 10) return "10학년 이상";
  return `${n}학년`;
}

/** 리포트 '1~6학년' 대상인지 (Grade 1~6) */
export function isElementaryGrade(raw: string | null | undefined): boolean {
  const n = gradeNumber(raw);
  return n !== null && n >= 1 && n <= 6;
}
