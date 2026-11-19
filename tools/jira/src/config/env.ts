import { existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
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

const envSchema = z.object({
  JIRA_BASE_URL: z.string().url().default("https://huyngovn.atlassian.net"),
  JIRA_EMAIL: z.string().email(),
  JIRA_API_TOKEN: z.string().min(1),
  JIRA_PROJECT_KEY: z.string().min(1).default("PMS"),
  JIRA_DEFAULT_JQL: z
    .string()
    .default("project = PMS AND statusCategory != Done ORDER BY updated DESC"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(
      `Missing or invalid env. Copy .env.example → .env and set: ${missing}`,
    );
  }
  return parsed.data;
}