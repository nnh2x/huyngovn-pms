import { loadBotConfig } from "../config.js";
import { mergePullRequest } from "../gh.js";
import { closeJiraForPr } from "../jira-close.js";
import { getPullRequest } from "../gh.js";
import { reviewPullRequest } from "../review-pr.js";
import { repoRoot } from "../shell.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run bot:pipeline");
  process.exit(1);
}

async function main(): Promise<void> {
  const config = loadBotConfig();
  const review = reviewPullRequest(prNumber);

  if (!review.approved) {
    console.error("Review failed — not merging");
    process.exit(1);
  }

  if (config.autoMerge) {
    mergePullRequest(repoRoot(), prNumber, config.mergeMethod);
  }

  const pr = getPullRequest(repoRoot(), prNumber);
  if (review.issueKey) {
    await closeJiraForPr({
      issueKey: review.issueKey,
      prUrl: pr.url,
      prTitle: pr.title,
    });
  }

  console.log("Pipeline complete");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});