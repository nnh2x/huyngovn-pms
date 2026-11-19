export type JiraIssueSummary = {
  key: string;
  summary: string;
  status: string;
  issueType: string;
  assignee: string | null;
  updated: string;
};

export type JiraIssueDetail = JiraIssueSummary & {
  description: string | null;
  priority: string | null;
  labels: string[];
  url: string;
};

export type JiraSearchResult = {
  issues: JiraIssueSummary[];
  total: number;
};