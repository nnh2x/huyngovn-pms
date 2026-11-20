export function parseQuantity(value: string): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`Invalid quantity: ${value}`);
  }
  return n;
}

export function formatQuantity(n: number): string {
  return n.toFixed(4);
}

export function addQuantities(a: string, b: string): string {
  return formatQuantity(parseQuantity(a) + parseQuantity(b));
}

export function maxReceivableQuantity(
  orderedQty: string,
  tolerancePercent: number,
): string {
  const ordered = parseQuantity(orderedQty);
  const cap = ordered * (1 + Math.max(0, tolerancePercent) / 100);
  return formatQuantity(cap);
}
