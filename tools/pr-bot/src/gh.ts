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

/** GITHUB_TOKEN in Actions cannot submit APPROVE / REQUEST_CHANGES (GitHub policy). */
function effectiveReviewEvent(
  event: "APPROVE" | "COMMENT" | "REQUEST_CHANGES",
): "APPROVE" | "COMMENT" | "REQUEST_CHANGES" {
  const forceComment =
    process.env.BOT_REVIEW_AS_COMMENT === "true" ||
    process.env.BOT_REVIEW_AS_COMMENT === "1" ||
    (process.env.GITHUB_ACTIONS === "true" &&
      process.env.BOT_ALLOW_ACTIONS_APPROVE !== "true" &&
      process.env.BOT_ALLOW_ACTIONS_APPROVE !== "1");
  if (forceComment && event !== "COMMENT") return "COMMENT";
  return event;
}

export function postReview(
  cwd: string,
  prNumber: number,
  body: string,
  event: "APPROVE" | "COMMENT" | "REQUEST_CHANGES",
): void {
  const resolved = effectiveReviewEvent(event);
  const eventFlag =
    resolved === "APPROVE"
      ? "--approve"
      : resolved === "REQUEST_CHANGES"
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