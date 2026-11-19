import { extractIssueKey } from "../issue-key.js";
import { loadBotConfig } from "../config.js";
import { getPullRequest } from "../gh.js";
import { closeJiraForPr } from "../jira-close.js";
import { repoRoot } from "../shell.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
const issueOverride = process.argv[3];

if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run bot:jira-close [PMS-123]");
  process.exit(1);
}

function prContextFromEnv(): {
  title: string;
  url: string;
  headRefName: string;
} | null {
  const url = process.env.GITHUB_PR_URL;
  const title = process.env.GITHUB_PR_TITLE;
  if (!url || !title) return null;
  return {
    title,
    url,
    headRefName: process.env.GITHUB_HEAD_REF ?? "",
  };
}

async function main(): Promise<void> {
  const config = loadBotConfig();
  const root = repoRoot();
  const fromEvent = prContextFromEnv();
  const pr = fromEvent ?? getPullRequest(root, prNumber);

  const issueKey =
    issueOverride ??
    extractIssueKey([pr.headRefName, pr.title], config) ??
    process.env.JIRA_ISSUE_KEY;

  if (!issueKey) {
    throw new Error("Could not resolve Jira issue key from PR");
  }

  const result = await closeJiraForPr({
    issueKey,
    prUrl: pr.url,
    prTitle: pr.title,
  });

  console.log(JSON.stringify({ issueKey, status: result.status }, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});