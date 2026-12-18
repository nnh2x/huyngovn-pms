import type { QuotationEntryLine } from "./types";

/**
 * Shared quotation calculations. Money math is done in integer cents to
 * avoid float drift, mirroring the backend formula:
 * total = sum(line totals) + sum(delivery fees), where a line total is
 * quantity x unit price (see backend computeTotals).
 */

export function isEntryLineCompleted(line: QuotationEntryLine): boolean {
  return Number(line.unitPrice) > 0 && !!line.neededByDate;
}

export function lineItemAmountCents(line: QuotationEntryLine): number {
  return Math.round(
    (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0) * 100,
  );
}

export function lineShippingCents(line: QuotationEntryLine): number {
  return line.fees.reduce(
    (sum, fee) =>
      fee.feeAmount === ""
        ? sum
        : sum + Math.round((Number(fee.feeAmount) || 0) * 100),
    0,
  );
}

export type QuotationSummary = {
  totalItems: number;
  completedItems: number;
  remainingItems: number;
  totalLocations: number;
  itemAmountCents: number;
  shippingCents: number;
  totalCents: number;
  byLoc: Map<string, number>;
};

export function summarizeQuotation(
  lines: QuotationEntryLine[],
): QuotationSummary {
  let completedItems = 0;
  let itemAmountCents = 0;
  let shippingCents = 0;
  const byLoc = new Map<string, number>();
  const locationIds = new Set<string>();
  for (const line of lines) {
    if (isEntryLineCompleted(line)) completedItems += 1;
    itemAmountCents += lineItemAmountCents(line);
    for (const fee of line.fees) {
      locationIds.add(fee.deliveryLocationId);
      if (fee.feeAmount === "") continue;
      const cents = Math.round((Number(fee.feeAmount) || 0) * 100);
      shippingCents += cents;
      byLoc.set(
        fee.deliveryLocationId,
        (byLoc.get(fee.deliveryLocationId) ?? 0) + cents,
      );
    }
  }
  return {
    totalItems: lines.length,
    completedItems,
    remainingItems: lines.length - completedItems,
    totalLocations: locationIds.size,
    itemAmountCents,
    shippingCents,
    totalCents: itemAmountCents + shippingCents,
    byLoc,
  };
}
