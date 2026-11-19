import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";
import { z } from "zod";

const repoRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

for (const envPath of [
  resolve(repoRoot, ".env"),
  resolve(process.cwd(), ".env"),
]) {
  if (existsSync(envPath)) {
    loadDotenv({ path: envPath });
    break;
  }
}

function emptyToUndefined(val: unknown): unknown {
  if (typeof val === "string" && val.trim() === "") return undefined;
  return val;
}

const optionalKey = z.preprocess(
  emptyToUndefined,
  z.string().min(1).optional(),
);

const envSchema = z.object({
  AGENT_REVIEW_API_KEY: optionalKey,
  XAI_API_KEY: optionalKey,
  OPENAI_API_KEY: optionalKey,
  AGENT_REVIEW_BASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default("https://api.x.ai/v1"),
  ),
  AGENT_REVIEW_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("grok-4.7"),
  ),
  AGENT_REVIEW_MAX_DIFF_CHARS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().default(150_000),
  ),
  AGENT_ISSUE_KEY_PATTERN: z.string().default("PMS-\\d+"),
});

export type AgentEnv = z.infer<typeof envSchema>;

function parseAgentEnv(): AgentEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid PR agent env — see .env.example: ${issues}`);
  }
  return parsed.data;
}

export function resolveLlmApiKey(env: AgentEnv): string {
  return (
    env.AGENT_REVIEW_API_KEY ??
    env.XAI_API_KEY ??
    env.OPENAI_API_KEY ??
    ""
  );
}

export function loadAgentEnv(): AgentEnv {
  return parseAgentEnv();
}