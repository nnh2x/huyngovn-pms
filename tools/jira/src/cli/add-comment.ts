import { loadEnv } from "../config/env.js";
import { JiraClient } from "../jira/jira.client.js";

const issueKey = process.argv[2];
const message = process.argv.slice(3).join(" ");

async function main(): Promise<void> {
  if (!issueKey || !message) {
    throw new Error('Usage: npm run jira:comment -- PMS-123 "Done on branch feature/PMS-123"');
  }
  const env = loadEnv();
  const jira = new JiraClient(env);
  await jira.addComment(issueKey.toUpperCase(), message);
  console.log(`Comment added to ${issueKey.toUpperCase()}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});