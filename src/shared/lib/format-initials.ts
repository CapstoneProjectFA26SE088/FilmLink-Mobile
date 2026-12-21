export type FormatInitialsOptions = {
  readonly fallback?: string;
  readonly locale?: string;
  readonly singleWordMode?: 'first-char' | 'two-chars';
};

export function formatInitials(
  input: string,
  { fallback = 'FL', locale = 'vi-VN', singleWordMode = 'first-char' }: FormatInitialsOptions = {},
): string {
  const words = input.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return fallback;
  }
  const firstWord = words[0];
  if (!firstWord) {
    return fallback;
  }
  if (words.length === 1) {
    const chars = Array.from(firstWord);
    const slice = singleWordMode === 'two-chars' ? chars.slice(0, 2).join('') : (chars[0] ?? '');
    return slice.toLocaleUpperCase(locale) || fallback;
  }
  const firstChar = Array.from(firstWord)[0] ?? '';
  const lastWord = words[words.length - 1] ?? '';
  const lastChar = Array.from(lastWord)[0] ?? '';
  return `${firstChar}${lastChar}`.toLocaleUpperCase(locale) || fallback;
}
