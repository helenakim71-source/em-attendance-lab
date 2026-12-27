const HANGUL_RE = /[\u3131-\u318E\uAC00-\uD7A3]/;

export function hasHangul(value: string | null | undefined): boolean {
  return Boolean(value) && HANGUL_RE.test(value as string);
}

/**
 * 화면·리포트·엑셀에 보여 줄 학생 이름.
 *
 * DB의 `students.name` 원본은 절대 바꾸지 않고, 표시할 때만 정리합니다.
 * - 한글이 있는 이름: 괄호 안 영문 병기나 뒤에 붙은 영문 이름을 지웁니다.
 *   예) "김태선 (Taeseon Kim)" → "김태선", "국예나 Ye Na Kuk" → "국예나"
 * - 한글 괄호 설명은 그대로 둡니다. 예) "허서연(키르기스스탄)" → 그대로
 * - 숫자만 있는 구분 번호는 남깁니다. 예) "미국 방문 1" → "미국 방문 1"
 * - 한글이 전혀 없는 영문 전용 이름은 그대로 둡니다. 예) "Minjun Kim" → 그대로
 */
export function formatStudentDisplayName(name: string | null | undefined): string {
  const raw = (name ?? "").trim();
  if (!raw) return "";
  if (!HANGUL_RE.test(raw)) return raw;

  // 1) 괄호 묶음 정리: 안에 한글이 없으면(영문/숫자만) 통째로 제거, 한글이 있으면 안쪽 영문 토큰만 제거
  let out = raw.replace(
    /\s*([(（\[【])\s*([^()（）\[\]【】]*)\s*([)）\]】])/g,
    (_match, open: string, inner: string, close: string) => {
      if (!HANGUL_RE.test(inner)) return "";
      const cleanedInner = stripEnglishTokens(inner);
      return cleanedInner ? `${open}${cleanedInner}${close}` : "";
    }
  );

  // 2) 공백으로 나뉜 토큰 중 한글 없이 영문만 있는 토큰 제거 ("Ye", "Na", "Kuk" 등)
  out = stripEnglishTokens(out);

  out = out
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([)）\]】,])/g, "$1")
    .trim();

  return out || raw;
}

function stripEnglishTokens(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => HANGUL_RE.test(token) || isNumberToken(token))
    .join(" ");
}

/** 숫자만 있는 토큰은 영문 이름이 아니라 구분용 번호(예: "미국 방문 1")이므로 그대로 둡니다 */
function isNumberToken(token: string): boolean {
  return /^[0-9]+$/.test(token);
}
