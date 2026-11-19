import { loadBotConfig } from "./config.js";
import { extractIssueKey } from "./issue-key.js";
import {
  checksPassed,
  formatCheckReport,
  runRepoChecks,
} from "./checks.js";
import { getPullRequest, postReview } from "./gh.js";
import { execSync } from "node:child_process";
import { repoRoot } from "./shell.js";

/** Scan only added lines; skip bot/docs/CI wiring (env names are not secrets). */
const SECRET_SCAN_SKIP_PATH_PREFIXES = [
  "tools/pr-bot/",
  "tools/pr-agent/",
  ".github/workflows/",
];

const SECRET_SCAN_SKIP_SUFFIXES = [".md", ".yml", ".example"];

function addedLinesFromDiff(
  diff: string,
  skipPathPrefixes: string[],
): string {
  let file = "";
  const lines: string[] = [];
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ b/")) {
      file = line.slice("+++ b/".length);
      continue;
    }
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    if (skipPathPrefixes.some((p) => file.startsWith(p))) continue;
    if (SECRET_SCAN_SKIP_SUFFIXES.some((s) => file.endsWith(s))) continue;
    lines.push(line.slice(1));
  }
  return lines.join("\n");
}

/** Env var names, GitHub Actions expressions, empty .env placeholders. */
function isBenignApiKeyMention(line: string): boolean {
  if (/\$\{\{/.test(line)) return true;
  if (/\b(secret|Secret|repository secret)\b/i.test(line)) return true;
  if (/\b(apiKey|resolveLlmApiKey|assertAgentApiKey|optionalKey)\b/.test(line))
    return true;
  if (/^[+#\-\s|`]*[A-Z0-9_]*(API_KEY|_SECRET)\s*=\s*$/i.test(line.trim()))
    return true;
  const assign = line.match(
    /(?:api[_-]?key|xai[-_]?api)\s*[:=]\s*['"]?([^'"#\s]+)/i,
  );
  if (!assign) return true;
  const value = assign[1];
  if (value.length < 12) return true;
  if (/^[A-Z0-9_]+$/.test(value)) return true;
  return false;
}

function scanDiffForSecrets(cwd: string, prNumber: number): string[] {
  let diff = "";
  const baseSha = process.env.GITHUB_BASE_SHA;
  const headSha = process.env.GITHUB_HEAD_SHA;
  try {
    if (baseSha && headSha) {
      diff = execSync(`git diff ${baseSha}...${headSha}`, {
        cwd,
        encoding: "utf8",
      });
    } else if (process.env.GITHUB_ACTIONS === "true") {
      diff = execSync(`gh pr diff ${prNumber}`, {
        cwd,
        encoding: "utf8",
      });
    } else {
      const base =
        process.env.GITHUB_BASE_REF ??
        process.env.BOT_DIFF_BASE ??
        "main";
      execSync(`git fetch origin ${base} --depth=1`, {
        cwd,
        encoding: "utf8",
        stdio: "pipe",
      });
      diff = execSync(`git diff origin/${base}...HEAD`, {
        cwd,
        encoding: "utf8",
      });
    }
  } catch {
    return [];
  }
  const scanText = addedLinesFromDiff(diff, SECRET_SCAN_SKIP_PATH_PREFIXES);
  if (!scanText.trim()) return [];

  const findings: string[] = [];
  for (const line of scanText.split("\n")) {
    if (line.trim() === "") continue;
    if (/AKIA[0-9A-Z]{16}/.test(line)) {
      findings.push("Heuristic: AWS-style key in PR diff");
      continue;
    }
    if (/BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/.test(line)) {
      findings.push("Heuristic: private key block in PR diff");
      continue;
    }
    if (/(?:api[_-]?key|xai[-_]?api)/i.test(line) && !isBenignApiKeyMention(line)) {
      findings.push("Heuristic: possible API key in PR diff");
    }
  }
  return [...new Set(findings)];
}

export type ReviewResult = {
  issueKey: string | null;
  approved: boolean;
  steps: ReturnType<typeof runRepoChecks>;
  secretWarnings: string[];
  prNumber: number;
};

export function reviewPullRequest(prNumber: number): ReviewResult {
  const config = loadBotConfig();
  const root = repoRoot();
  const pr = getPullRequest(root, prNumber);

  if (pr.isDraft) {
    throw new Error(`PR #${prNumber} is draft — skip bot until ready for review`);
  }

  const issueKey = extractIssueKey(
    [pr.headRefName, pr.title],
    config,
  );

  if (config.requireIssueKeyInBranch && !issueKey) {
    throw new Error(
      `Branch/title must include ${config.issueKeyPattern} (got: ${pr.headRefName})`,
    );
  }

  const steps = runRepoChecks(config);
  const secretWarnings = scanDiffForSecrets(root, prNumber);
  const approved =
    checksPassed(steps) && secretWarnings.length === 0;

  const body = [
    "## 🤖 PMS PR Bot — review",
    "",
    issueKey ? `**Jira:** ${issueKey}` : "_No issue key detected_",
    "",
    "### Checks",
    formatCheckReport(steps),
    "",
    secretWarnings.length
      ? `### ⚠️ Secret heuristics\n${secretWarnings.map((w) => `- ${w}`).join("\n")}`
      : "### Secret heuristics\n- ✅ None flagged",
    "",
    approved
      ? "_Bot: **APPROVE** — CI checks passed._"
      : "_Bot: **REQUEST CHANGES** — fix failures before merge._",
    process.env.GITHUB_ACTIONS === "true"
      ? "_On GitHub Actions, bot posts a **comment** only (token cannot formal APPROVE)._"
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  postReview(root, prNumber, body, approved ? "APPROVE" : "REQUEST_CHANGES");

  return { issueKey, approved, steps, secretWarnings, prNumber };
}