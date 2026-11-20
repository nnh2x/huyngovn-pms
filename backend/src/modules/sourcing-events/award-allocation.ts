import {
  addMoney,
  asMoney,
  compareMoney,
  isPositiveMoney,
  parseMoney,
} from '../../common/money';

export type AwardAllocationInput = {
  sourcingEventLineId: string;
  awardedAmount: string;
};

export type EventLineCap = {
  sourcingEventLineId: string;
  lineAmount: string;
};

export function sumByEventLine(
  allocations: AwardAllocationInput[],
): Map<string, string> {
  const totals = new Map<string, string>();
  for (const row of allocations) {
    const prior = totals.get(row.sourcingEventLineId) ?? '0.00';
    totals.set(
      row.sourcingEventLineId,
      addMoney(prior, parseMoney(row.awardedAmount, 'awardedAmount')),
    );
  }
  return totals;
}

export function assertAllocationsWithinCaps(
  allocations: AwardAllocationInput[],
  caps: EventLineCap[],
): void {
  const capByLine = new Map(
    caps.map((c) => [c.sourcingEventLineId, parseMoney(c.lineAmount)]),
  );
  const summed = sumByEventLine(allocations);
  for (const [lineId, total] of summed) {
    const cap = capByLine.get(lineId);
    if (!cap) {
      throw new Error(`Unknown sourcing event line ${lineId}`);
    }
    if (compareMoney(total, cap) > 0) {
      throw new Error('Award allocation exceeds event line amount');
    }
  }
  for (const row of allocations) {
    const amount = parseMoney(row.awardedAmount, 'awardedAmount');
    if (!isPositiveMoney(amount)) {
      throw new Error('Awarded amount must be positive');
    }
  }
}

export function totalAwardedAmount(
  allocations: AwardAllocationInput[],
): string {
  return allocations.reduce(
    (acc, row) => addMoney(acc, parseMoney(row.awardedAmount, 'awardedAmount')),
    '0.00',
  );
}

export type PoInputLine = {
  supplierTenantId: string;
  purchaseRequisitionLineId: string;
  sourcingEventLineId: string;
  supplierQuotationId: string;
  supplierQuotationLineId: string;
  awardedAmount: string;
  unitPrice: string;
  currency: string;
  leadTimeDays: number | null;
};

export type PoInputSupplierGroup = {
  supplierTenantId: string;
  currency: string;
  lines: PoInputLine[];
  totalAmount: string;
};

export function groupPoInputBySupplier(
  rows: PoInputLine[],
): PoInputSupplierGroup[] {
  const bySupplier = new Map<string, PoInputLine[]>();
  for (const row of rows) {
    const bucket = bySupplier.get(row.supplierTenantId) ?? [];
    bucket.push(row);
    bySupplier.set(row.supplierTenantId, bucket);
  }
  const groups: PoInputSupplierGroup[] = [];
  for (const [supplierTenantId, lines] of bySupplier) {
    const currency = lines[0]?.currency ?? 'VND';
    const totalAmount = lines.reduce(
      (acc, line) => addMoney(acc, asMoney(line.awardedAmount)),
      '0.00',
    );
    groups.push({ supplierTenantId, currency, lines, totalAmount });
  }
  groups.sort((a, b) => a.supplierTenantId.localeCompare(b.supplierTenantId));
  return groups;
}
