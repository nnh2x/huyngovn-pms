import { runAgentReview } from "../agent-review.js";
import { loadAgentConfig } from "../config.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run agent:review");
  process.exit(1);
}

const config = loadAgentConfig();
if (
  !config.apiKey &&
  process.env.AGENT_REVIEW_SKIP_IF_NO_KEY === "true" &&
  process.env.GITHUB_ACTIONS === "true"
) {
  console.log(
    "::notice::PR Agent skipped — set repository secret XAI_API_KEY to enable Grok review.",
  );
  process.exit(0);
}

try {
  const result = await runAgentReview(prNumber);
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}