/** Word count, splitting on whitespace. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * Rough token count: about four characters per token for English and code.
 * Shown with "≈"; the recorded output token count is used when we have it.
 */
export function approxTokens(text: string): number {
  return Math.round(text.length / 4);
}
