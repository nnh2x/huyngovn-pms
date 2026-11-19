import { loadBotConfig } from "../config.js";
import { mergePullRequest, getPullRequest } from "../gh.js";
import { repoRoot } from "../shell.js";

const prNumber = Number(process.env.PR_NUMBER ?? process.argv[2]);
if (!Number.isInteger(prNumber) || prNumber <= 0) {
  console.error("Usage: PR_NUMBER=1 npm run bot:merge");
  process.exit(1);
}

const config = loadBotConfig();
const auto =
  process.env.BOT_AUTO_MERGE === "true" || process.env.BOT_AUTO_MERGE === "1";

if (!config.autoMerge && !auto) {
  console.error("autoMerge disabled in bot.config.json (set BOT_AUTO_MERGE=1 to override)");
  process.exit(1);
}

const root = repoRoot();
const pr = getPullRequest(root, prNumber);

if (pr.isDraft) {
  console.error("Cannot merge draft PR");
  process.exit(1);
}

if (pr.mergeable === "CONFLICTING") {
  console.error("PR has merge conflicts");
  process.exit(1);
}

try {
  mergePullRequest(root, prNumber, config.mergeMethod);
  console.log(`Merged PR #${prNumber} (${config.mergeMethod})`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}