import { runAgentReview } from "../agent-review.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run agent:review");
  process.exit(1);
}

try {
  const result = await runAgentReview(prNumber);
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}