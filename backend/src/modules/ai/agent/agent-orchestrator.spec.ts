/* eslint-disable @typescript-eslint/require-await -- jest mocks resolve immediately */
jest.mock(
  '@nestjs/typeorm',
  () =>
    new Proxy(
      {},
      {
        get: () => () => () => undefined,
      },
    ),
);

import { AgentOrchestratorService } from './agent-orchestrator.service';
import { ToolRegistryService } from './tool-registry.service';
import type { AiService, AiCompletion } from '../ai.service';

function fakeAi(responses: AiCompletion[]): AiService {
  let i = 0;
  return {
    completeChat: jest.fn(async () => {
      const r = responses[Math.min(i, responses.length - 1)];
      i += 1;
      return r;
    }),
    parseJsonContent: (raw: string) => {
      const trimmed = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      return JSON.parse(trimmed);
    },
  } as unknown as AiService;
}

describe('AgentOrchestratorService', () => {
  it('runs a multi-step tool loop, validates chart refs, and persists the run', async () => {
    const registry = new ToolRegistryService();
    registry.register({
      name: 'compare_supplier_quotations',
      description: 'compare',
      parameters: { type: 'object', properties: {} },
      stage: 'calculating_costs',
      readOnly: true,
      handler: async (ctx) => {
        const ref = ctx.addDataset({ kind: 'ranking', rows: [] });
        return {
          summary: 'QT-1 total 100.00',
          datasets: [{ ref, dataset: ctx.datasets.get(ref)! }],
          suggestedChart: { chartType: 'line', datasetRef: ref },
        };
      },
    });

    const ai = fakeAi([
      {
        content: null,
        toolCalls: [
          { id: 'c1', name: 'compare_supplier_quotations', arguments: {} },
        ],
        provider: 'fake',
        model: 'fake-model',
      },
      {
        content: JSON.stringify({
          text: 'QT-1 is cheapest at 100.00 based on backend totals.',
          blocks: [
            { type: 'chart', chartType: 'line', datasetRef: 'ds_1' },
            { type: 'chart', chartType: 'line', datasetRef: 'ds_bogus' },
          ],
          suggestedQuestions: ['What about shipping?'],
        }),
        toolCalls: [],
        provider: 'fake',
        model: 'fake-model',
      },
    ]);

    const savedMessages: unknown[] = [];
    const conversations = {
      appendMessage: jest.fn(async (_u: unknown, _c: string, m: unknown) => {
        savedMessages.push(m);
        return { id: `msg-${savedMessages.length}` };
      }),
      recentMessages: jest.fn(async () => []),
      touchTitle: jest.fn(async () => undefined),
      updateSummary: jest.fn(async () => undefined),
    };
    const runRepo = {
      create: (v: unknown) => v,
      save: jest.fn(async (v: Record<string, unknown>) => ({
        id: 'run-1',
        ...v,
      })),
      update: jest.fn(async () => undefined),
    };
    const toolRepo = {
      create: (v: unknown) => v,
      save: jest.fn(async (v: Record<string, unknown>) => ({
        id: 'exec-1',
        ...v,
      })),
      update: jest.fn(async () => undefined),
    };

    const orchestrator = new AgentOrchestratorService(
      ai,
      registry,
      {} as never,
      conversations as never,
      { log: jest.fn(async () => ({})) } as never,
      {
        get: () => ({
          provider: 'fake',
          model: 'fake-model',
          timeoutMs: 30000,
          maxTokens: 1000,
          temperature: 0,
          agent: {
            maxSteps: 6,
            maxToolCalls: 12,
            timeoutMs: 60000,
            temperature: 0,
          },
        }),
      } as never,
      runRepo as never,
      toolRepo as never,
    );

    const events: string[] = [];
    const response = await orchestrator.run({
      user: {
        sub: 'u1',
        email: 'b@test',
        role: 'buyer',
        tenantId: 't1',
      } as never,
      conversation: { id: 'conv-1', tenantId: 't1' } as never,
      userText: 'Which supplier is cheapest?',
      emit: (e) => events.push(e.event),
    });

    expect(response.status).toBe('completed');
    expect(response.blocks).toHaveLength(2); // text + valid chart only
    expect(response.blocks[1]).toMatchObject({
      type: 'chart',
      datasetRef: 'ds_1',
    });
    expect(response.datasets['ds_1']).toBeDefined();
    expect(events).toContain('tool.started');
    expect(events).toContain('response.completed');
    expect(runRepo.update).toHaveBeenCalledWith(
      'run-1',
      expect.objectContaining({ status: 'completed' }),
    );
    expect(toolRepo.update).toHaveBeenCalledWith(
      'exec-1',
      expect.objectContaining({ status: 'completed' }),
    );
  });

  it('falls back to text + deterministic chart when the model returns non-JSON', async () => {
    const registry = new ToolRegistryService();
    registry.register({
      name: 'rank_suppliers_by_cost',
      description: 'rank',
      parameters: { type: 'object', properties: {} },
      stage: 'calculating_costs',
      readOnly: true,
      handler: async (ctx) => {
        const ref = ctx.addDataset({ kind: 'ranking', rows: [] });
        return {
          summary: 'ranked',
          datasets: [{ ref, dataset: ctx.datasets.get(ref)! }],
          suggestedChart: {
            chartType: 'horizontal_bar',
            datasetRef: ref,
            metric: 'total',
          },
        };
      },
    });
    const ai = fakeAi([
      {
        content: null,
        toolCalls: [
          { id: 'c1', name: 'rank_suppliers_by_cost', arguments: {} },
        ],
        provider: 'fake',
        model: 'fake-model',
      },
      {
        content: 'Plain text answer without JSON.',
        toolCalls: [],
        provider: 'fake',
        model: 'fake-model',
      },
    ]);
    const orchestrator = new AgentOrchestratorService(
      ai,
      registry,
      {} as never,
      {
        appendMessage: jest.fn(async () => ({ id: 'm' })),
        recentMessages: jest.fn(async () => []),
        touchTitle: jest.fn(async () => undefined),
        updateSummary: jest.fn(async () => undefined),
      } as never,
      { log: jest.fn(async () => ({})) } as never,
      {
        get: () => ({
          provider: 'fake',
          model: 'fake-model',
          timeoutMs: 30000,
          maxTokens: 1000,
          temperature: 0,
          agent: {
            maxSteps: 6,
            maxToolCalls: 12,
            timeoutMs: 60000,
            temperature: 0,
          },
        }),
      } as never,
      {
        create: (v: unknown) => v,
        save: jest.fn(async (v: Record<string, unknown>) => ({
          id: 'run-1',
          ...v,
        })),
        update: jest.fn(async () => undefined),
      } as never,
      {
        create: (v: unknown) => v,
        save: jest.fn(async (v: Record<string, unknown>) => ({
          id: 'e',
          ...v,
        })),
        update: jest.fn(async () => undefined),
      } as never,
    );

    const response = await orchestrator.run({
      user: {
        sub: 'u1',
        email: 'b@test',
        role: 'buyer',
        tenantId: 't1',
      } as never,
      conversation: { id: 'conv-1', tenantId: 't1' } as never,
      userText: 'Rank them',
    });
    expect(response.status).toBe('partial');
    expect(response.blocks).toHaveLength(2);
    expect(response.blocks[1]).toMatchObject({
      type: 'chart',
      chartType: 'horizontal_bar',
    });
    expect(response.warnings.join(' ')).toContain('not structured JSON');
  });
});
