import type { BotConfig } from "./config.js";
import { run, repoRoot } from "./shell.js";

export type CheckStep = { name: string; ok: boolean; detail?: string };

export function runRepoChecks(config: BotConfig): CheckStep[] {
  const root = repoRoot();
  const steps: CheckStep[] = [];

  const skipNpmCi =
    process.env.BOT_SKIP_NPM_CI === "true" ||
    (process.env.GITHUB_ACTIONS === "true" &&
      process.env.BOT_RUN_NPM_CI !== "true");

  if (!skipNpmCi) {
    const npmCi = run("npm", ["ci"], root);
    steps.push({
      name: "npm ci",
      ok: npmCi.ok,
      detail: npmCi.ok ? undefined : npmCi.stderr.slice(-2000),
    });
    if (!npmCi.ok) return steps;
  } else {
    steps.push({ name: "npm ci", ok: true, detail: "(skipped — already ran in CI)" });
  }

  if (config.checks.buildBackend) {
    const build = run("npm", ["run", "build:be"], root);
    steps.push({
      name: "build:be",
      ok: build.ok,
      detail: build.ok ? undefined : build.stderr.slice(-2000),
    });
  }

  if (config.checks.testBackend) {
    const test = run("npm", ["run", "test:be"], root, {
      NODE_ENV: "test",
      JEST_NO_WATCHMAN: "1",
      CI: "true",
    });
    steps.push({
      name: "test:be",
      ok: test.ok,
      detail: test.ok ? undefined : test.stderr.slice(-2000),
    });
  }

  if (config.checks.testE2eBackend) {
    const e2e = run(
      "npm",
      ["run", "test:e2e", "-w", "backend"],
      root,
      { NODE_ENV: "test", JEST_NO_WATCHMAN: "1", CI: "true" },
    );
    steps.push({
      name: "test:e2e (backend)",
      ok: e2e.ok,
      detail: e2e.ok ? undefined : e2e.stderr.slice(-2000),
    });
  }

  if (config.checks.e2eSmokeBackend) {
    const smoke = run(
      "npm",
      ["run", "e2e:smoke", "-w", "backend"],
      root,
      { NODE_ENV: "test", JEST_NO_WATCHMAN: "1", CI: "true" },
    );
    steps.push({
      name: "e2e:smoke (backend)",
      ok: smoke.ok,
      detail: smoke.ok ? undefined : smoke.stderr.slice(-2000),
    });
  }

  return steps;
}

export function checksPassed(steps: CheckStep[]): boolean {
  return steps.length > 0 && steps.every((s) => s.ok);
}

export function formatCheckReport(steps: CheckStep[]): string {
  const lines = steps.map(
    (s) => `- ${s.ok ? "✅" : "❌"} **${s.name}**${s.detail ? `\n  \`\`\`\n${s.detail}\n  \`\`\`` : ""}`,
  );
  return lines.join("\n");
}