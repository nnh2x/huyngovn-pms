import { compareMoney } from '../../common/money';

export type ComparisonLineCell = {
  quotationId: string;
  supplierTenantId: string;
  unitPrice: string;
  taxAmount: string;
  subtotalExTax: string;
  lineTotal: string;
  quantity: string | null;
};

export function lowestLineTotalQuotationId(
  cells: ComparisonLineCell[],
): string | null {
  if (cells.length === 0) return null;
  let best = cells[0];
  for (const cell of cells.slice(1)) {
    if (compareMoney(cell.lineTotal, best.lineTotal) < 0) {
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

export function allSameCurrency(currencies: string[]): boolean {
  if (currencies.length === 0) return true;
  const first = currencies[0];
  return currencies.every((c) => c === first);
}
