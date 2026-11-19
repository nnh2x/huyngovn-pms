import { loadEnv } from "../config/env.js";
import { JiraClient } from "../jira/jira.client.js";

async function main(): Promise<void> {
  const env = loadEnv();
  const jira = new JiraClient(env);
  const me = await jira.myself();
  console.log(`Connected as ${me.displayName} (${me.accountId})`);
  console.log(`Site: ${env.JIRA_BASE_URL} | Project: ${env.JIRA_PROJECT_KEY}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});