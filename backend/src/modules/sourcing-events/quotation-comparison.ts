import { compareMoney } from '../../common/money';

export type ComparisonLineCell = {
  quotationId: string;
  supplierTenantId: string;
  unitPrice: string;
  taxAmount: string;
  subtotalExTax: string;
  /** qty × unit price + tax — excludes delivery fees (stored separately). */
  lineTotal: string;
  /** Sum of this quote line's delivery fees across delivery locations. */
  shippingCost: string;
  /** lineTotal + shippingCost — the comparable per-item cost (§8.1). */
  evaluatedTotalCost: string;
  quantity: string | null;
};

/**
 * Historical name kept for compatibility: despite "LineTotal", the
 * winner is ranked by evaluated cost (line total + shipping) so a
 * cheap item price with expensive freight does not win by default.
 */
export function lowestLineTotalQuotationId(
  cells: ComparisonLineCell[],
): string | null {
  if (cells.length === 0) return null;
  const costOf = (c: ComparisonLineCell) => c.evaluatedTotalCost ?? c.lineTotal;
  let best = cells[0];
  for (const cell of cells.slice(1)) {
    if (compareMoney(costOf(cell), costOf(best)) < 0) {
      best = cell;
    }
  }
  return best.quotationId;
}

export function rankByTotalAmountAsc(
  rows: { quotationId: string; totalAmount: string }[],
): Map<string, number> {
  const sorted = [...rows].sort((a, b) =>
    compareMoney(a.totalAmount, b.totalAmount),
  );
  const ranks = new Map<string, number>();
  let rank = 1;
  for (const row of sorted) {
    ranks.set(row.quotationId, rank);
    rank += 1;
  }
  return ranks;
}

/**
 * Negotiation rounds are numbered by the backend per quotation +
 * event line, in negotiation creation order (1..n). The first
 * submitted quotation version is round 0 (initial quote). Later
 * versions (revised resubmissions) belong to the latest negotiation
 * whose response (or creation, when unanswered) precedes the
 * submission. Clients must display these explicit round numbers
 * instead of inventing rounds from timestamps or event counts.
 */
export type TrendNegotiationRef = {
  id: string;
  createdAt: Date | string;
  responseCreatedAt?: Date | string | null;
};

function refTime(v: Date | string): number {
  return v instanceof Date ? v.getTime() : new Date(v).getTime();
}

export function negotiationRoundsInOrder(
  negotiations: TrendNegotiationRef[],
): Map<string, number> {
  const sorted = [...negotiations].sort(
    (a, b) => refTime(a.createdAt) - refTime(b.createdAt),
  );
  const rounds = new Map<string, number>();
  sorted.forEach((neg, i) => rounds.set(neg.id, i + 1));
  return rounds;
}

export function roundForSubmission(
  negotiations: TrendNegotiationRef[],
  submittedAt: Date | string,
  isFirstSubmission: boolean,
): { roundNumber: number | null; negotiationId: string | null } {
  const at = refTime(submittedAt);
  const rounds = negotiationRoundsInOrder(negotiations);
  let match: TrendNegotiationRef | null = null;
  let matchAt = -Infinity;
  for (const neg of negotiations) {
    const effective = refTime(neg.responseCreatedAt ?? neg.createdAt);
    if (effective <= at && effective >= matchAt) {
      match = neg;
      matchAt = effective;
    }
  }
  if (match) {
    return {
      roundNumber: rounds.get(match.id) ?? null,
      negotiationId: match.id,
    };
  }
  return isFirstSubmission
    ? { roundNumber: 0, negotiationId: null }
    : { roundNumber: null, negotiationId: null };
}

export function allSameCurrency(currencies: string[]): boolean {
  if (currencies.length === 0) return true;
  const first = currencies[0];
  return currencies.every((c) => c === first);
}
