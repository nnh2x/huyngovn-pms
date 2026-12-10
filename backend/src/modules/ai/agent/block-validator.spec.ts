import { validateAgentBlocks, embedDatasets } from './block-validator';
import type { AgentDataset } from './agent.types';

const datasets = new Map<string, AgentDataset>([
  ['ds_1', { kind: 'ranking', rows: [] }],
]);

describe('validateAgentBlocks', () => {
  it('keeps valid blocks and drops charts with unknown datasetRefs', () => {
    const { blocks, warnings } = validateAgentBlocks(
      [
        { type: 'text', text: 'hello' },
        { type: 'chart', chartType: 'line', datasetRef: 'ds_1' },
        { type: 'chart', chartType: 'line', datasetRef: 'ds_missing' },
        { type: 'chart', chartType: 'evil_chart', datasetRef: 'ds_1' },
        { type: 'script', code: 'alert(1)' },
      ],
      datasets,
    );
    expect(blocks).toHaveLength(2);
    expect(blocks[1]).toMatchObject({ type: 'chart', datasetRef: 'ds_1' });
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('caps table rows and keeps action proposals inert', () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({ n: i }));
    const { blocks } = validateAgentBlocks(
      [
        {
          type: 'table',
          columns: [{ key: 'n', title: 'N' }],
          rows,
        },
        {
          type: 'action_proposal',
          title: 'Send negotiation',
          description: 'would mutate',
          status: 'approved',
        },
      ],
      datasets,
    );
    const table = blocks.find((b) => b.type === 'table');
    expect(table?.type).toBe('table');
    if (table?.type === 'table') expect(table.rows).toHaveLength(200);
    const proposal = blocks.find((b) => b.type === 'action_proposal');
    expect(proposal).toMatchObject({ status: 'proposed' });
  });

  it('embeds dataset payloads into chart blocks for persistence', () => {
    const blocks = validateAgentBlocks(
      [{ type: 'chart', chartType: 'line', datasetRef: 'ds_1' }],
      datasets,
    ).blocks;
    const embedded = embedDatasets(blocks, datasets);
    expect(embedded[0]).toMatchObject({
      type: 'chart',
      dataset: { kind: 'ranking' },
    });
  });
});
