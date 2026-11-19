import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const botConfigSchema = z.object({
  issueKeyPattern: z.string().default("PMS-\\d+"),
  jiraDoneTransition: z.string().default("Done"),
  requireIssueKeyInBranch: z.boolean().default(true),
  autoMerge: z.boolean().default(true),
  mergeMethod: z.enum(["merge", "squash", "rebase"]).default("squash"),
  checks: z
    .object({
      buildBackend: z.boolean().default(true),
      testBackend: z.boolean().default(true),
      testE2eBackend: z.boolean().default(false),
      e2eSmokeBackend: z.boolean().default(true),
    })
    .default({}),
});

export type BotConfig = z.infer<typeof botConfigSchema>;

export function loadBotConfig(): BotConfig {
  const root = dirname(fileURLToPath(import.meta.url));
  const path = join(root, "..", "bot.config.json");
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return botConfigSchema.parse(raw);
}

export function issueKeyRegex(config: BotConfig): RegExp {
  return new RegExp(config.issueKeyPattern, "i");
}