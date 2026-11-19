import { reviewPullRequest } from "../review-pr.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run bot:review");
  process.exit(1);
}

try {
  const result = reviewPullRequest(prNumber);
  console.log(
    JSON.stringify(
      {
        pr: result.prNumber,
        issueKey: result.issueKey,
        approved: result.approved,
      },
      null,
      2,
    ),
  );
  process.exit(result.approved ? 0 : 1);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}