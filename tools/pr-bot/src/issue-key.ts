import type { BotConfig } from "./config.js";
import { issueKeyRegex } from "./config.js";

export function extractIssueKey(
  sources: string[],
  config: BotConfig,
): string | null {
  const re = issueKeyRegex(config);
  for (const text of sources) {
    const match = text.match(re);
    if (match) return match[0].toUpperCase();
  }
  return null;
}