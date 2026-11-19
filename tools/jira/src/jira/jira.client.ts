import type { AppEnv } from "../config/env.js";
import type {
  JiraIssueDetail,
  JiraIssueSummary,
  JiraSearchResult,
} from "./jira.types.js";
import type {
  JiraTransition,
  JiraTransitionsResponse,
} from "./jira.transitions.js";

type JiraUser = { displayName?: string } | null;
type JiraStatus = { name?: string };
type JiraIssueType = { name?: string };
type JiraPriority = { name?: string };

type JiraIssueFields = {
  summary?: string;
  status?: JiraStatus;
  issuetype?: JiraIssueType;
  assignee?: JiraUser;
  updated?: string;
  description?: unknown;
  priority?: JiraPriority;
  labels?: string[];
};

type JiraIssuePayload = {
  key: string;
  fields: JiraIssueFields;
};

function authHeader(email: string, token: string): string {
  const raw = `${email}:${token}`;
  return `Basic ${Buffer.from(raw, "utf8").toString("base64")}`;
}

function textFromAdf(node: unknown): string | null {
  if (node == null) return null;
  if (typeof node === "string") return node;
  if (typeof node !== "object") return null;

  const doc = node as {
    type?: string;
    text?: string;
    content?: unknown[];
  };

  if (doc.type === "text" && doc.text) return doc.text;
  if (!Array.isArray(doc.content)) return null;

  return doc.content
    .map((child) => textFromAdf(child))
    .filter((s): s is string => Boolean(s))
    .join("\n");
}

function mapSummary(issue: JiraIssuePayload): JiraIssueSummary {
  const f = issue.fields;
  return {
    key: issue.key,
    summary: f.summary ?? "(no summary)",
    status: f.status?.name ?? "Unknown",
    issueType: f.issuetype?.name ?? "Issue",
    assignee: f.assignee?.displayName ?? null,
    updated: f.updated ?? "",
  };
}

export class JiraClient {
  constructor(private readonly env: AppEnv) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const url = new URL(path, this.env.JIRA_BASE_URL);
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader(this.env.JIRA_EMAIL, this.env.JIRA_API_TOKEN),
        ...init?.headers,
      },
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Jira ${res.status} ${res.statusText}: ${body.slice(0, 500)}`);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async myself(): Promise<{ displayName: string; accountId: string }> {
    return this.request("/rest/api/3/myself");
  }

  async search(jql: string, maxResults = 25): Promise<JiraSearchResult> {
    const data = await this.request<{
      total: number;
      issues: JiraIssuePayload[];
    }>("/rest/api/3/search/jql", {
      method: "POST",
      body: JSON.stringify({
        jql,
        maxResults,
        fields: ["summary", "status", "issuetype", "assignee", "updated"],
      }),
    });

    return {
      total: data.total,
      issues: data.issues.map(mapSummary),
    };
  }

  async getIssue(key: string): Promise<JiraIssueDetail> {
    const issue = await this.request<JiraIssuePayload>(
      `/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,status,issuetype,assignee,updated,description,priority,labels`,
    );
    const base = mapSummary(issue);
    const f = issue.fields;
    return {
      ...base,
      description: textFromAdf(f.description),
      priority: f.priority?.name ?? null,
      labels: f.labels ?? [],
      url: `${this.env.JIRA_BASE_URL}/browse/${issue.key}`,
    };
  }

  async addComment(issueKey: string, body: string): Promise<void> {
    await this.request(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment`, {
      method: "POST",
      body: JSON.stringify({
        body: {
          type: "doc",
          version: 1,
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: body }],
            },
          ],
        },
      }),
    });
  }

  async listOpenForProject(): Promise<JiraSearchResult> {
    return this.search(this.env.JIRA_DEFAULT_JQL);
  }

  async listTransitions(issueKey: string): Promise<JiraTransition[]> {
    const data = await this.request<JiraTransitionsResponse>(
      `/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`,
    );
    return data.transitions ?? [];
  }

  async transitionIssue(
    issueKey: string,
    opts: { transitionId?: string; transitionName?: string },
  ): Promise<{ status: string }> {
    let transitionId = opts.transitionId;
    if (!transitionId && opts.transitionName) {
      const transitions = await this.listTransitions(issueKey);
      const match = transitions.find(
        (t) => t.name.toLowerCase() === opts.transitionName!.toLowerCase(),
      );
      if (!match) {
        throw new Error(
          `Transition "${opts.transitionName}" not available for ${issueKey}`,
        );
      }
      transitionId = match.id;
    }
    if (!transitionId) {
      throw new Error("transitionId or transitionName is required");
    }

    await this.request(
      `/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`,
      {
        method: "POST",
        body: JSON.stringify({ transition: { id: transitionId } }),
      },
    );

    const issue = await this.getIssue(issueKey);
    return { status: issue.status };
  }
}