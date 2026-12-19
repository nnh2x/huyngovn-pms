import {
  addMoney,
  asMoney,
  compareMoney,
  parseMoney,
  subMoney,
} from '../../common/money';

/**
 * Pure derivations behind the PR Detail workspace (GET /:id/workspace).
 *
 * Approval status already lives on the PR (`approvalStatus`). The two
 * status dimensions below are *derived* from stored facts (line
 * counters, reservations, live allocations, POs) so they can never
 * drift from the underlying data — no extra stored status columns.
 */

export type PrLifecycleStatus =
  | 'active'
  | 'pending_cancellation'
  | 'partially_cancelled'
  | 'fully_cancelled'
  | 'closed';

export type PrProcurementStatus =
  | 'not_allocated'
  | 'partially_allocated'
  | 'fully_allocated'
  | 'partially_ordered'
  | 'fully_ordered'
  | 'completed';

export type PrWorkspaceActionKey =
  | 'submit'
  | 'withdraw_approval'
  | 'revise'
  | 'create_rfq'
  | 'view_related_rfqs'
  | 'cancel_pr'
  | 'cancel_remaining'
  | 'export'
  | 'view_activity_history';

export type PrWorkspaceAction = {
  /** Stable machine key the frontend maps to a label/icon/handler. */
  action: PrWorkspaceActionKey;
  enabled: boolean;
  /** Machine reason code when disabled; frontend localizes it. */
  reason?: string;
};

const PR_TERMINAL_STATUSES = ['cancelled', 'recalled', 'rejected', 'closed'];

export function derivePrLifecycleStatus(input: {
  status: string;
  cancellationApprovalStatus?: string | null;
  cancelledAmount: string;
  activeAmount: string;
}): PrLifecycleStatus {
  if (input.status === 'closed') return 'closed';
  if (input.cancellationApprovalStatus === 'pending') {
    return 'pending_cancellation';
  }
  const cancelled = parseMoney(input.cancelledAmount);
  const active = parseMoney(input.activeAmount);
  const hasCancelled = compareMoney(cancelled, '0.00') > 0;
  if (
    input.status === 'cancelled' ||
    (hasCancelled && compareMoney(active, '0.00') <= 0)
  ) {
    return 'fully_cancelled';
  }
  if (hasCancelled) return 'partially_cancelled';
  return 'active';
}

export function derivePrItemLifecycleStatus(input: {
  cancelledQuantity: string | null;
  cancelledAmount: string;
  activeAmount: string;
}): Exclude<PrLifecycleStatus, 'pending_cancellation' | 'closed'> {
  const active = parseMoney(input.activeAmount);
  const cancelledQty =
    input.cancelledQuantity != null ? Number(input.cancelledQuantity) : 0;
  const hasCancelled =
    compareMoney(parseMoney(input.cancelledAmount), '0.00') > 0 ||
    cancelledQty > 0;
  if (!hasCancelled) return 'active';
  return compareMoney(active, '0.00') <= 0
    ? 'fully_cancelled'
    : 'partially_cancelled';
}

/**
 * Procurement progress for a PR (or one line), in amount terms so
 * quantity-less service lines participate. `allocatedAmount` counts
 * live sourcing allocations (draft/sent events, which still include
 * awarded events — event status stays 'sent' after award), and
 * `orderedAmount` is the subset already converted to POs, so the
 * effective allocation never double-counts ordered quantity.
 */
export function derivePrProcurementStatus(input: {
  activeAmount: string;
  allocatedAmount: string;
  orderedAmount: string;
  receivedAmount?: string;
}): PrProcurementStatus {
  const active = parseMoney(input.activeAmount);
  const allocated = parseMoney(input.allocatedAmount);
  const ordered = parseMoney(input.orderedAmount);
  const received = parseMoney(input.receivedAmount ?? '0.00');
  const effectiveAllocated =
    compareMoney(allocated, ordered) >= 0 ? allocated : ordered;

  if (compareMoney(active, '0.00') <= 0) {
    return compareMoney(ordered, '0.00') > 0 ? 'completed' : 'not_allocated';
  }
  if (compareMoney(ordered, '0.00') > 0) {
    if (compareMoney(ordered, active) >= 0) {
      return compareMoney(received, ordered) >= 0
        ? 'completed'
        : 'fully_ordered';
    }
    return 'partially_ordered';
  }
  if (compareMoney(effectiveAllocated, active) >= 0) return 'fully_allocated';
  if (compareMoney(effectiveAllocated, '0.00') > 0)
    return 'partially_allocated';
  return 'not_allocated';
}

export function derivePrWorkspaceActions(input: {
  status: string;
  cancellationApprovalStatus?: string | null;
  hasAvailableAmount: boolean;
  hasRelatedRfqs: boolean;
  hasCancellableRemaining: boolean;
}): PrWorkspaceAction[] {
  const actions: PrWorkspaceAction[] = [];
  const terminal = PR_TERMINAL_STATUSES.includes(input.status);
  const cancellationPending = input.cancellationApprovalStatus === 'pending';

  if (input.status === 'draft') {
    actions.push({
      action: 'submit',
      enabled: !cancellationPending,
      ...(cancellationPending ? { reason: 'cancellation_pending' } : {}),
    });
  }
  if (input.status === 'submitted' || input.status === 'pending_approval') {
    actions.push({
      action: 'withdraw_approval',
      enabled: !cancellationPending,
      ...(cancellationPending ? { reason: 'cancellation_pending' } : {}),
    });
  }
  if (input.status === 'returned') {
    actions.push({ action: 'revise', enabled: true });
  }
  if (input.status === 'approved') {
    if (cancellationPending) {
      actions.push({
        action: 'create_rfq',
        enabled: false,
        reason: 'cancellation_pending',
      });
    } else if (!input.hasAvailableAmount) {
      actions.push({
        action: 'create_rfq',
        enabled: false,
        reason: 'no_available_quantity',
      });
    } else {
      actions.push({ action: 'create_rfq', enabled: true });
    }
  }
  if (input.hasRelatedRfqs) {
    actions.push({ action: 'view_related_rfqs', enabled: true });
  }
  if (!terminal) {
    if (cancellationPending) {
      actions.push({
        action: 'cancel_pr',
        enabled: false,
        reason: 'cancellation_pending',
      });
    } else if (input.hasCancellableRemaining) {
      actions.push({ action: 'cancel_pr', enabled: true });
      actions.push({ action: 'cancel_remaining', enabled: true });
    }
  }
  actions.push({ action: 'export', enabled: true });
  actions.push({ action: 'view_activity_history', enabled: true });
  return actions;
}

export function sumMoneyStrings(values: string[]): string {
  return values.reduce((acc, v) => addMoney(acc, asMoney(v)), '0.00');
}

export function activeAmountOf(original: string, cancelled: string): string {
  const active = subMoney(asMoney(original), asMoney(cancelled));
  return compareMoney(parseMoney(active), '0.00') < 0 ? '0.00' : active;
}

/** Percentage (0–100, 1 decimal) of numerator over denominator, money strings. */
export function moneyPercent(numerator: string, denominator: string): number {
  const den = Number(denominator);
  if (!Number.isFinite(den) || den <= 0) return 0;
  const pct = (Number(numerator) / den) * 100;
  if (!Number.isFinite(pct) || pct < 0) return 0;
  return Math.min(100, Math.round(pct * 10) / 10);
}
