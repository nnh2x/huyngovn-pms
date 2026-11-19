import { run } from "./shell.js";

export type PullRequest = {
  number: number;
  title: string;
  url: string;
  headRefName: string;
  baseRefName: string;
  isDraft: boolean;
  mergeable: string;
  state: string;
};

export function ghJson<T>(args: string[], cwd: string): T {
  const res = run("gh", ["pr", "view", ...args], cwd);
  if (!res.ok) {
    throw new Error(res.stderr || res.stdout || "gh pr view failed");
  }
  return JSON.parse(res.stdout) as T;
}

export function getPullRequest(
  cwd: string,
  prNumber: number,
): PullRequest {
  const fields =
    "number,title,url,headRefName,baseRefName,isDraft,mergeable,state,mergedAt";
  return ghJson([String(prNumber), "--json", fields], cwd);
}

export function postReview(
  cwd: string,
  prNumber: number,
  body: string,
  event: "APPROVE" | "COMMENT" | "REQUEST_CHANGES",
): void {
  const eventFlag =
    event === "APPROVE"
      ? "--approve"
      : event === "REQUEST_CHANGES"
        ? "--request-changes"
        : "--comment";
  const res = run(
    "gh",
    ["pr", "review", String(prNumber), eventFlag, "--body", body],
    cwd,
  );
  if (!res.ok) {
    throw new Error(res.stderr || res.stdout || "gh pr review failed");
  }
}

export function mergePullRequest(
  cwd: string,
  prNumber: number,
  method: "merge" | "squash" | "rebase",
): void {
  const res = run(
    "gh",
    ["pr", "merge", String(prNumber), `--${method}`, "--delete-branch"],
    cwd,
  );
  if (!res.ok) {
    throw new Error(res.stderr || res.stdout || "gh pr merge failed");
  }
}