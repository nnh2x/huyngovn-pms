import { buildBlueprint } from './demo-blueprint.builder';
import { assertBlueprint, normalizeRequest } from './demo-blueprint';

describe('demo blueprint', () => {
  it('builds a seeded fallback plan with no future completed documents', () => {
    const now = new Date('2026-06-15T00:00:00.000Z');
    const request = normalizeRequest({
      seed: 'trial-seed',
      industries: ['INDUSTRIAL_SUPPLIES'],
      dataVolume: 'light',
      historicalYears: 3,
      now,
    });
    const first = buildBlueprint(request, null, 'fallback');
    const second = buildBlueprint(request, null, 'fallback');
    assertBlueprint(first);
    expect(first.scenarios.length).toBe(request.volume.purchaseRequisitions);
    expect(first.items.length).toBeGreaterThan(0);
    expect(first.suppliers.length).toBeGreaterThan(1);
    expect(JSON.stringify(first.scenarios)).toBe(
      JSON.stringify(second.scenarios),
    );
    for (const scenario of first.scenarios) {
      if (
        ['direct_po', 'rfq_awarded', 'pr_rejected', 'pr_cancelled'].includes(
          scenario.kind,
        )
      ) {
        expect(scenario.date <= '2026-06-15').toBe(true);
      }
      for (const line of scenario.lines) {
        expect(line.quantity * line.unitPrice).toBeGreaterThan(0);
      }
    }
  });

  it('clamps an oversized AI catalog to the volume cap', () => {
    const request = normalizeRequest({
      seed: 'cap',
      industries: ['OTHER'],
      industryOther: 'packaging cooperative',
      dataVolume: 'light',
      now: new Date('2026-03-01T00:00:00.000Z'),
    });
    const blueprint = buildBlueprint(
      request,
      {
        items: Array.from({ length: 400 }, (_, i) => ({
          name: `Fictional item ${i}`,
          unitPrice: 10,
        })),
      },
      'ai',
    );
    expect(blueprint.items.length).toBeLessThanOrEqual(request.volume.items);
    expect(blueprint.source).toBe('ai');
    assertBlueprint(blueprint);
  });
});
