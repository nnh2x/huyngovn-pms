import {
  derivePrItemLifecycleStatus,
  derivePrLifecycleStatus,
  derivePrProcurementStatus,
  derivePrWorkspaceActions,
} from './pr-workspace';

describe('derivePrLifecycleStatus', () => {
  it('keeps approved PRs active until demand is cancelled', () => {
    expect(
      derivePrLifecycleStatus({
        status: 'approved',
        cancellationApprovalStatus: 'none',
        cancelledAmount: '0.00',
        activeAmount: '100.00',
      }),
    ).toBe('active');
  });

  it('distinguishes partially cancelled from the approval result', () => {
    expect(
      derivePrLifecycleStatus({
        status: 'approved',
        cancellationApprovalStatus: 'approved',
        cancelledAmount: '40.00',
        activeAmount: '60.00',
      }),
    ).toBe('partially_cancelled');
  });

  it('reports fully cancelled when no active amount remains', () => {
    expect(
      derivePrLifecycleStatus({
        status: 'approved',
        cancellationApprovalStatus: 'approved',
        cancelledAmount: '100.00',
        activeAmount: '0.00',
      }),
    ).toBe('fully_cancelled');
  });

  it('prioritizes a pending cancellation over partial amounts', () => {
    expect(
      derivePrLifecycleStatus({
        status: 'approved',
        cancellationApprovalStatus: 'pending',
        cancelledAmount: '40.00',
        activeAmount: '60.00',
      }),
    ).toBe('pending_cancellation');
  });
});

describe('derivePrItemLifecycleStatus', () => {
  it('marks a line with remaining amount active even after partial cancel', () => {
    expect(
      derivePrItemLifecycleStatus({
        cancelledQuantity: '2.0000',
        cancelledAmount: '20.00',
        activeAmount: '80.00',
      }),
    ).toBe('partially_cancelled');
  });
});

describe('derivePrProcurementStatus', () => {
  const base = {
    activeAmount: '100.00',
    allocatedAmount: '0.00',
    orderedAmount: '0.00',
  };

  it('starts at not allocated', () => {
    expect(derivePrProcurementStatus(base)).toBe('not_allocated');
  });

  it('tracks allocation before orders exist', () => {
    expect(
      derivePrProcurementStatus({ ...base, allocatedAmount: '30.00' }),
    ).toBe('partially_allocated');
    expect(
      derivePrProcurementStatus({ ...base, allocatedAmount: '100.00' }),
    ).toBe('fully_allocated');
  });

  it('does not double count ordered quantity inside allocated', () => {
    // Awarded RFQ allocation stays in allocatedAmount; the PO subset
    // must not resurrect availability or regress the status.
    expect(
      derivePrProcurementStatus({
        ...base,
        allocatedAmount: '100.00',
        orderedAmount: '40.00',
      }),
    ).toBe('partially_ordered');
  });

  it('completes only when the full active demand is received', () => {
    expect(
      derivePrProcurementStatus({ ...base, orderedAmount: '100.00' }),
    ).toBe('fully_ordered');
    expect(
      derivePrProcurementStatus({
        ...base,
        orderedAmount: '100.00',
        receivedAmount: '100.00',
      }),
    ).toBe('completed');
  });
});

describe('derivePrWorkspaceActions', () => {
  it('blocks RFQ creation while cancellation approval is pending', () => {
    const actions = derivePrWorkspaceActions({
      status: 'approved',
      cancellationApprovalStatus: 'pending',
      hasAvailableAmount: true,
      hasRelatedRfqs: false,
      hasCancellableRemaining: true,
    });
    expect(actions).toContainEqual({
      action: 'create_rfq',
      enabled: false,
      reason: 'cancellation_pending',
    });
  });

  it('offers submit only for drafts and never cancels terminal PRs', () => {
    expect(
      derivePrWorkspaceActions({
        status: 'draft',
        cancellationApprovalStatus: 'none',
        hasAvailableAmount: false,
        hasRelatedRfqs: false,
        hasCancellableRemaining: true,
      }).map((a) => a.action),
    ).toContain('submit');
    expect(
      derivePrWorkspaceActions({
        status: 'cancelled',
        cancellationApprovalStatus: 'approved',
        hasAvailableAmount: false,
        hasRelatedRfqs: false,
        hasCancellableRemaining: false,
      }).map((a) => a.action),
    ).not.toContain('cancel_pr');
  });
});
