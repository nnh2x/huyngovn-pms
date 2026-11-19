import { loadEnv } from "../config/env.js";
import { JiraClient } from "../jira/jira.client.js";

const limit = Number(process.argv[2] ?? "20");
const jqlArg = process.argv[3];

async function main(): Promise<void> {
  const env = loadEnv();
  const jira = new JiraClient(env);
  const jql = jqlArg ?? env.JIRA_DEFAULT_JQL;
  const { total, issues } = await jira.search(jql, limit);

  console.log(`Found ${total} issue(s). Showing ${issues.length}:\n`);
  for (const i of issues) {
    console.log(
      `${i.key}\t[${i.status}] ${i.issueType}\t${i.summary}\t@${i.assignee ?? "unassigned"}`,
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});