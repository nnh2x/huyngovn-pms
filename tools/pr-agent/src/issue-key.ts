export function extractIssueKey(
  texts: string[],
  pattern: string,
): string | null {
  const re = new RegExp(pattern, "i");
  for (const text of texts) {
    const match = text.match(re);
    if (match) return match[0].toUpperCase();
  }
  return null;
}