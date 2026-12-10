import {
  CHART_TYPES,
  type AgentBlock,
  type AgentDataset,
  type ChartType,
} from './agent.types';

const BLOCK_TYPES = new Set([
  'text',
  'markdown',
  'kpi',
  'chart',
  'table',
  'recommendation',
  'warning',
  'action_proposal',
]);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown, max = 4000): string =>
  typeof v === 'string' ? v.slice(0, max) : '';

/**
 * Validate model-produced UI blocks against the allowlist.
 * Financial values are never taken from the model: chart blocks
 * may only reference datasets produced by backend tools in this
 * run (datasetRef must exist), and table rows pass through
 * size-capped. Invalid blocks are dropped with a warning.
 */
export function validateAgentBlocks(
  raw: unknown,
  datasets: Map<string, AgentDataset>,
): { blocks: AgentBlock[]; warnings: string[] } {
  const warnings: string[] = [];
  if (!Array.isArray(raw)) {
    return { blocks: [], warnings: ['Model returned no valid blocks'] };
  }
  const blocks: AgentBlock[] = [];
  for (const item of raw.slice(0, 12)) {
    if (!isRecord(item) || typeof item.type !== 'string') continue;
    if (!BLOCK_TYPES.has(item.type)) {
      warnings.push(`Dropped unsupported block type: ${item.type}`);
      continue;
    }
    switch (item.type) {
      case 'text': {
        const text = str(item.text);
        if (text) blocks.push({ type: 'text', text });
        break;
      }
      case 'markdown': {
        const markdown = str(item.markdown);
        if (markdown) blocks.push({ type: 'markdown', markdown });
        break;
      }
      case 'kpi': {
        const items = Array.isArray(item.items)
          ? item.items
              .filter(isRecord)
              .slice(0, 8)
              .map((kpi) => ({
                label: str(kpi.label, 200),
                value: str(kpi.value, 200),
                sub: kpi.sub ? str(kpi.sub, 300) : undefined,
              }))
              .filter((kpi) => kpi.label && kpi.value)
          : [];
        if (items.length) blocks.push({ type: 'kpi', items });
        break;
      }
      case 'chart': {
        const chartType = str(item.chartType, 32);
        const datasetRef = str(item.datasetRef, 128);
        if (!(CHART_TYPES as string[]).includes(chartType)) {
          warnings.push(`Dropped chart with unsupported type: ${chartType}`);
          break;
        }
        if (!datasetRef || !datasets.has(datasetRef)) {
          warnings.push(
            `Dropped chart referencing unknown dataset: ${datasetRef || '(empty)'}`,
          );
          break;
        }
        blocks.push({
          type: 'chart',
          chartType: chartType as ChartType,
          title: item.title ? str(item.title, 300) : undefined,
          datasetRef,
          metric: item.metric ? str(item.metric, 64) : undefined,
          currency: item.currency ? str(item.currency, 16) : undefined,
        });
        break;
      }
      case 'table': {
        const columns: Array<{
          key: string;
          title: string;
          align?: 'left' | 'right' | 'center';
        }> = Array.isArray(item.columns)
          ? item.columns
              .filter(isRecord)
              .slice(0, 12)
              .map((c) => ({
                key: str(c.key, 128),
                title: str(c.title, 200),
                align:
                  c.align === 'right'
                    ? ('right' as const)
                    : c.align === 'center'
                      ? ('center' as const)
                      : undefined,
              }))
              .filter((c) => c.key)
          : [];
        const rows = Array.isArray(item.rows)
          ? item.rows
              .filter(isRecord)
              .slice(0, 200)
              .map((r) => {
                const out: Record<string, string | number | null> = {};
                for (const [k, v] of Object.entries(r)) {
                  out[k] =
                    typeof v === 'number' || typeof v === 'string'
                      ? typeof v === 'string'
                        ? v.slice(0, 500)
                        : v
                      : null;
                }
                return out;
              })
          : [];
        if (columns.length && rows.length) {
          blocks.push({
            type: 'table',
            title: item.title ? str(item.title, 300) : undefined,
            columns,
            rows,
          });
        }
        break;
      }
      case 'recommendation': {
        const items: Array<{
          title: string;
          detail?: string;
          level?: 'info' | 'success' | 'warning';
        }> = Array.isArray(item.items)
          ? item.items
              .filter(isRecord)
              .slice(0, 8)
              .map((rec) => ({
                title: str(rec.title, 300),
                detail: rec.detail ? str(rec.detail, 1000) : undefined,
                level:
                  rec.level === 'success'
                    ? ('success' as const)
                    : rec.level === 'warning'
                      ? ('warning' as const)
                      : ('info' as const),
              }))
              .filter((rec) => rec.title)
          : [];
        if (items.length) {
          blocks.push({
            type: 'recommendation',
            title: item.title ? str(item.title, 300) : undefined,
            items,
          });
        }
        break;
      }
      case 'warning': {
        const text = str(item.text, 1000);
        if (text) blocks.push({ type: 'warning', text });
        break;
      }
      case 'action_proposal': {
        // Read-only MVP: proposals render as inert suggestions and are
        // never executed (Phase 5 owns the approval/execution flow).
        blocks.push({
          type: 'action_proposal',
          title: str(item.title, 300) || 'Suggestion',
          description: str(item.description, 2000),
          status: 'proposed',
        });
        break;
      }
    }
  }
  return { blocks, warnings };
}

export function embedDatasets(
  blocks: AgentBlock[],
  datasets: Map<string, AgentDataset>,
): AgentBlock[] {
  const out: Array<Record<string, unknown>> = blocks.map((block) => {
    if (block.type !== 'chart') return block;
    const dataset = datasets.get(block.datasetRef);
    return dataset ? { ...block, dataset } : { ...block };
  });
  return out as unknown as AgentBlock[];
}
