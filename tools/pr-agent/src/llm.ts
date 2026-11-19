import type { AgentConfig } from "./config.js";

const SYSTEM_PROMPT = `You are a senior engineer reviewing a pull request for the PMS (Purchasing Management System) monorepo: NestJS backend, React frontend.

Review the unified diff and PR context. Write in Vietnamese or English (match the PR description language when obvious).

Structure your review with these sections (use markdown headings):
## Tóm tắt
## Logic & regressions
## Bảo mật
## Tests
## Gợi ý (nếu có)

Rules:
- Be specific: cite file paths and behaviors from the diff.
- Flag missing tests when behavior changes.
- Do not invent code that is not in the diff.
- Severity: use 🔴 blocking, 🟡 should fix, 🟢 nit.
- Do not approve or request changes formally; this is advisory feedback only.
- If the diff is truncated, say what you could not verify.`;

export async function reviewDiffWithLlm(
  config: AgentConfig,
  input: {
    prTitle: string;
    prBody: string;
    issueKey: string | null;
    diff: string;
  },
): Promise<string> {
  const userContent = [
    `PR title: ${input.prTitle}`,
    input.issueKey ? `Jira: ${input.issueKey}` : "",
    input.prBody ? `PR description:\n${input.prBody}` : "",
    "",
    "Unified diff:",
    "```diff",
    input.diff,
    "```",
  ]
    .filter(Boolean)
    .join("\n");

  const url = `${config.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`LLM HTTP ${response.status}: ${text.slice(0, 2000)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("LLM returned empty content");
  }
  return content;
}