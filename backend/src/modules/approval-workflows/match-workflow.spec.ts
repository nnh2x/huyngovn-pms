import {
  pickBestWorkflowDefinition,
  workflowMatcherScore,
} from './match-workflow';

describe('match-workflow', () => {
  const base = {
    status: 'active' as const,
    documentType: 'purchase_requisition' as const,
    version: 1,
    minAmount: null,
    maxAmount: null,
    orgUnitId: null,
    costCenterId: null,
  };

  it('ranks specificity then version then id', () => {
    const defs = [
      {
        ...base,
        id: 'b',
        version: 1,
        costCenterId: 'cc-1',
      },
      {
        ...base,
        id: 'a',
        version: 2,
        orgUnitId: 'ou-1',
      },
      {
        ...base,
        id: 'c',
        version: 5,
      },
    ];
    const match = pickBestWorkflowDefinition(defs, {
      documentType: 'purchase_requisition',
      amount: '500.00',
      orgUnitId: 'ou-1',
      costCenterId: 'cc-1',
    });
    expect(match?.id).toBe('b');
    expect(workflowMatcherScore(defs[0]!)).toBeGreaterThan(
      workflowMatcherScore(defs[1]!),
    );
  });

  it('applies amount thresholds', () => {
    const defs = [
      {
        ...base,
        id: 'low',
        minAmount: '0.00',
        maxAmount: '1000.00',
      },
      {
        ...base,
        id: 'high',
        minAmount: '1000.01',
        maxAmount: null,
      },
    ];
    expect(
      pickBestWorkflowDefinition(defs, {
        documentType: 'purchase_requisition',
        amount: '2500.00',
      })?.id,
    ).toBe('high');
    expect(
      pickBestWorkflowDefinition(defs, {
        documentType: 'purchase_requisition',
        amount: '500.00',
      })?.id,
    ).toBe('low');
  });
});