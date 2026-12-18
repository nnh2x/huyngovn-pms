export type ChartType =
  | "line"
  | "horizontal_bar"
  | "heatmap"
  | "small_multiples"
  | "stacked_bar"
  | "waterfall"
  | "scatter"
  | "comparison_table"
  | "kpi_cards";

export type AgentBlock =
  | { type: "text"; text: string }
  | { type: "markdown"; markdown: string }
  | {
      type: "kpi";
      items: Array<{ label: string; value: string; sub?: string }>;
    }
  | {
      type: "chart";
      chartType: ChartType;
      title?: string;
      datasetRef: string;
      metric?: string;
      currency?: string;
      dataset?: AgentDataset;
    }
  | {
      type: "table";
      title?: string;
      columns: Array<{
        key: string;
        title: string;
        align?: "left" | "right" | "center";
      }>;
      rows: Array<Record<string, string | number | null>>;
    }
  | {
      type: "recommendation";
      title?: string;
      items: Array<{
        title: string;
        detail?: string;
        level?: "info" | "success" | "warning";
      }>;
    }
  | { type: "warning"; text: string }
  | {
      type: "action_proposal";
      title: string;
      description: string;
      status: "proposed";
    };

export type AgentDataset = {
  kind:
    | "price_trend"
    | "ranking"
    | "cost_breakdown"
    | "heatmap"
    | "savings"
    | "award_simulation"
    | "evaluation"
    | "behavior";
  currency?: string;
  metric?: string;
  quantity?: string | null;
  totalIncludesShipping?: boolean;
  series?: Array<Record<string, unknown>>;
  rows?: Array<Record<string, unknown>>;
  simulation?: Record<string, unknown>;
  criteria?: Array<Record<string, unknown>>;
  [key: string]: unknown;
};

export type AgentSource = {
  tool: string;
  rfqId?: string;
  quotationId?: string;
  documentNumber?: string;
  description?: string;
};

export type AgentResponse = {
  messageId: string;
  conversationId: string;
  runId: string;
  correlationId: string;
  status: "completed" | "failed" | "partial";
  blocks: AgentBlock[];
  sources: AgentSource[];
  warnings: string[];
  suggestedQuestions: string[];
  datasets: Record<string, AgentDataset>;
};

export type AgentEvent =
  | {
      event: "agent.started";
      data: { runId: string; correlationId: string; conversationId: string };
    }
  | { event: "agent.status"; data: { stage: string; toolName?: string } }
  | { event: "tool.started"; data: { toolName: string; stage: string } }
  | {
      event: "tool.completed";
      data: { toolName: string; durationMs: number; datasetRef?: string };
    }
  | { event: "tool.failed"; data: { toolName: string; error: string } }
  | { event: "response.delta"; data: { text: string } }
  | { event: "response.block"; data: { block: AgentBlock } }
  | { event: "response.completed"; data: { response: AgentResponse } }
  | { event: "response.failed"; data: { error: string; runId?: string } }
  | { event: "agent.cancelled"; data: { runId: string } };

export type AiConversation = {
  id: string;
  tenantId: string;
  userId: string | null;
  module: string;
  entityType: string | null;
  entityId: string | null;
  title: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AiStoredMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  blocks: AgentBlock[] | null;
  sources: AgentSource[] | null;
  model: string | null;
  createdAt: string;
};

export type AgentPageContext = {
  rfqId?: string;
  rfqLabel?: string;
  itemLineId?: string | null;
  itemLabel?: string;
  selectedQuotationIds?: string[];
  metric?: string | null;
  view?: string | null;
};
