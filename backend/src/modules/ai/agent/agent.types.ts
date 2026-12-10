import type { RequestUser } from '../../auth/jwt.strategy';

export type AgentBlock =
  | { type: 'text'; text: string }
  | { type: 'markdown'; markdown: string }
  | {
      type: 'kpi';
      items: Array<{ label: string; value: string; sub?: string }>;
    }
  | {
      type: 'chart';
      chartType: ChartType;
      title?: string;
      datasetRef: string;
      metric?: string;
      currency?: string;
    }
  | {
      type: 'table';
      title?: string;
      columns: Array<{
        key: string;
        title: string;
        align?: 'left' | 'right' | 'center';
      }>;
      rows: Array<Record<string, string | number | null>>;
    }
  | {
      type: 'recommendation';
      title?: string;
      items: Array<{
        title: string;
        detail?: string;
        level?: 'info' | 'success' | 'warning';
      }>;
    }
  | { type: 'warning'; text: string }
  | {
      type: 'action_proposal';
      title: string;
      description: string;
      status: 'proposed';
    };

export type ChartType =
  | 'line'
  | 'horizontal_bar'
  | 'heatmap'
  | 'small_multiples'
  | 'stacked_bar'
  | 'waterfall'
  | 'scatter'
  | 'comparison_table'
  | 'kpi_cards';

export const CHART_TYPES: ChartType[] = [
  'line',
  'horizontal_bar',
  'heatmap',
  'small_multiples',
  'stacked_bar',
  'waterfall',
  'scatter',
  'comparison_table',
  'kpi_cards',
];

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
  status: 'completed' | 'failed' | 'partial';
  blocks: AgentBlock[];
  sources: AgentSource[];
  warnings: string[];
  suggestedQuestions: string[];
  /** Datasets produced by tools in this run, keyed by datasetRef. */
  datasets: Record<string, AgentDataset>;
};

export type AgentDatasetKind =
  | 'price_trend'
  | 'ranking'
  | 'cost_breakdown'
  | 'heatmap'
  | 'savings'
  | 'award_simulation'
  | 'evaluation'
  | 'behavior';

export type AgentDataset = {
  kind: AgentDatasetKind;
  currency?: string;
  metric?: string;
  [key: string]: unknown;
};

export type AgentContextInput = {
  rfqId?: string;
  itemLineId?: string;
  selectedQuotationIds?: string[];
  metric?: string;
  view?: string;
};

export type ResolvedAgentContext = {
  scopedUser: RequestUser;
  tenantId: string;
  rfqId: string | null;
  itemLineId: string | null;
  selectedQuotationIds: string[];
  metric: string | null;
  view: string | null;
};

export type AgentStage =
  | 'loading_rfq'
  | 'reading_quotations'
  | 'analyzing_negotiation'
  | 'calculating_costs'
  | 'evaluating_suppliers'
  | 'simulating_award'
  | 'preparing_chart'
  | 'summarizing';

export type AgentEvent =
  | {
      event: 'agent.started';
      data: { runId: string; correlationId: string; conversationId: string };
    }
  | { event: 'agent.status'; data: { stage: AgentStage; toolName?: string } }
  | { event: 'tool.started'; data: { toolName: string; stage: AgentStage } }
  | {
      event: 'tool.completed';
      data: { toolName: string; durationMs: number; datasetRef?: string };
    }
  | { event: 'tool.failed'; data: { toolName: string; error: string } }
  | { event: 'response.delta'; data: { text: string } }
  | { event: 'response.block'; data: { block: AgentBlock } }
  | { event: 'response.completed'; data: { response: AgentResponse } }
  | { event: 'response.failed'; data: { error: string; runId?: string } }
  | { event: 'agent.cancelled'; data: { runId: string } };

export type AgentEventSink = (e: AgentEvent) => void;

export type ToolOutcome = {
  /** Compact, LLM-safe summary (aggregates only — never raw bulk data). */
  summary: string;
  /** Datasets registered under refs for chart blocks. */
  datasets?: Array<{ ref: string; dataset: AgentDataset }>;
  sources?: AgentSource[];
  warnings?: string[];
  suggestedChart?: {
    chartType: ChartType;
    datasetRef: string;
    metric?: string;
  };
};

export type AgentToolContext = {
  user: RequestUser;
  ctx: ResolvedAgentContext;
  timeoutMs: number;
  /** Run-scoped dataset registry (ref -> payload produced by tools). */
  datasets: Map<string, AgentDataset>;
  addDataset: (dataset: AgentDataset) => string;
};

export type AgentToolDefinition = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  stage: AgentStage;
  readOnly: true;
  handler: (
    ctx: AgentToolContext,
    args: Record<string, unknown>,
  ) => Promise<ToolOutcome>;
};
