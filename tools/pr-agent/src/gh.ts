import { run } from "./shell.js";

export type PullRequestMeta = {
  number: number;
  title: string;
  url: string;
  headRefName: string;
  baseRefName: string;
  body: string;
};

export function getPullRequest(cwd: string, prNumber: number): PullRequestMeta {
  const fields = "number,title,url,headRefName,baseRefName,body";
  const res = run(
    "gh",
    ["pr", "view", String(prNumber), "--json", fields],
    cwd,
  );
  if (!res.ok) {
    throw new Error(res.stderr || res.stdout || "gh pr view failed");
  }
  return JSON.parse(res.stdout) as PullRequestMeta;
}

export function getPullRequestDiff(cwd: string, prNumber: number): string {
  const res = run("gh", ["pr", "diff", String(prNumber)], cwd);
  if (!res.ok) {
    throw new Error(res.stderr || res.stdout || "gh pr diff failed");
  }
  return res.stdout;
}

export function postReviewComment(
  cwd: string,
  prNumber: number,
  body: string,
): void {
  const res = run(
    "gh",
    ["pr", "review", String(prNumber), "--comment", "--body", body],
    cwd,
  );
  if (!res.ok) {
    throw new Error(res.stderr || res.stdout || "gh pr review failed");
  }
}