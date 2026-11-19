import { formatCheckReport } from "../checks.js";
import { reviewPullRequest } from "../review-pr.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run bot:review");
  process.exit(1);
}

try {
  const result = reviewPullRequest(prNumber);
  const summary = {
    pr: result.prNumber,
    issueKey: result.issueKey,
    approved: result.approved,
    checks: result.steps.map((s) => ({ name: s.name, ok: s.ok })),
    secretWarnings: result.secretWarnings,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!result.approved) {
    console.error("\n--- check report ---\n");
    console.error(formatCheckReport(result.steps));
    if (result.secretWarnings.length) {
      console.error(
        "\nSecret heuristics:\n" +
          result.secretWarnings.map((w) => `- ${w}`).join("\n"),
      );
    }
  }
  process.exit(result.approved ? 0 : 1);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}