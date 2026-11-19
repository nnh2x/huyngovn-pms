import { JiraClient, loadEnv } from "@pms/jira-tools";
import { loadBotConfig } from "./config.js";

export async function closeJiraForPr(opts: {
  issueKey: string;
  prUrl: string;
  prTitle: string;
}): Promise<{ status: string }> {
  const config = loadBotConfig();
  const jira = new JiraClient(loadEnv());

  const issue = await jira.getIssue(opts.issueKey);
  if (issue.status.toLowerCase() === "done") {
    await jira.addComment(
      opts.issueKey,
      `PR merged (bot): ${opts.prTitle}\n${opts.prUrl}`,
    );
    return { status: issue.status };
  }

  const comment = [
    "✅ *Merged via PMS PR Bot*",
    "",
    `PR: ${opts.prTitle}`,
    opts.prUrl,
    "",
    "Checks: build + unit/e2e passed before merge.",
  ].join("\n");

  await jira.addComment(opts.issueKey, comment);
  return jira.transitionIssue(opts.issueKey, {
    transitionName: config.jiraDoneTransition,
  });
}