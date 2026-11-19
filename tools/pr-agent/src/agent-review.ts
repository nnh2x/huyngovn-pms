import { assertAgentApiKey, loadAgentConfig } from "./config.js";
import { getPullRequest, getPullRequestDiff, postReviewComment } from "./gh.js";
import { extractIssueKey } from "./issue-key.js";
import { reviewDiffWithLlm } from "./llm.js";
import { repoRoot } from "./shell.js";

function truncateDiff(diff: string, maxChars: number): {
  text: string;
  truncated: boolean;
} {
  if (diff.length <= maxChars) {
    return { text: diff, truncated: false };
  }
  return {
    text: `${diff.slice(0, maxChars)}\n\n[... diff truncated at ${maxChars} chars ...]`,
    truncated: true,
  };
}

export type AgentReviewResult = {
  prNumber: number;
  issueKey: string | null;
  truncated: boolean;
  model: string;
};

export async function runAgentReview(prNumber: number): Promise<AgentReviewResult> {
  const config = loadAgentConfig();
  assertAgentApiKey(config);
  const root = repoRoot();
  const pr = getPullRequest(root, prNumber);
  const issueKey = extractIssueKey(
    [pr.headRefName, pr.title],
    config.issueKeyPattern,
  );

  const rawDiff = getPullRequestDiff(root, prNumber);
  const { text: diff, truncated } = truncateDiff(
    rawDiff,
    config.maxDiffChars,
  );

  const llmBody = await reviewDiffWithLlm(config, {
    prTitle: pr.title,
    prBody: pr.body ?? "",
    issueKey,
    diff,
  });

  const body = [
    "## 🤖 PMS Agent — code review",
    "",
    issueKey ? `**Jira:** ${issueKey}` : "_No issue key in branch/title_",
    truncated
      ? "_Diff was truncated for model context — re-run locally if needed._"
      : "",
    "",
    llmBody,
    "",
    "---",
    "_Advisory only — does not approve, merge, or change Jira._",
  ]
    .filter((line) => line !== "")
    .join("\n");

  postReviewComment(root, prNumber, body);

  return {
    prNumber,
    issueKey,
    truncated,
    model: config.model,
  };
}