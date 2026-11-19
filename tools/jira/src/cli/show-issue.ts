import { loadEnv } from "../config/env.js";
import { JiraClient } from "../jira/jira.client.js";

const issueKey = process.argv[2];

async function main(): Promise<void> {
  if (!issueKey) {
    throw new Error("Usage: npm run jira:show -- PMS-123");
  }
  const env = loadEnv();
  const jira = new JiraClient(env);
  const issue = await jira.getIssue(issueKey.toUpperCase());

  console.log(`${issue.key} — ${issue.summary}`);
  console.log(`Status: ${issue.status} | Type: ${issue.issueType} | Priority: ${issue.priority ?? "-"}`);
  console.log(`Assignee: ${issue.assignee ?? "unassigned"}`);
  console.log(`URL: ${issue.url}`);
  if (issue.labels.length) console.log(`Labels: ${issue.labels.join(", ")}`);
  console.log("\n--- Description ---\n");
  console.log(issue.description ?? "(no description)");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});