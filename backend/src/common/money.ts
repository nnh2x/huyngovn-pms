const MONEY_RE = /^\d+(\.\d{1,2})?$/;

export function parseSignedMoney(
  value: string | number,
  field = 'amount',
): string {
  const trimmed =
    typeof value === 'number' ? value.toFixed(2) : String(value).trim();
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const amount = parseMoney(unsigned, field);
  return negative ? `-${amount}` : amount;
}

export function parseMoney(value: string | number, field = 'amount'): string {
  const trimmed =
    typeof value === 'number' ? value.toFixed(2) : String(value).trim();
  if (!MONEY_RE.test(trimmed)) {
    throw new Error(`Invalid ${field}`);
  }
  const [whole, frac = ''] = trimmed.split('.');
  const padded = `${whole}.${(frac + '00').slice(0, 2)}`;
  return padded;
}

export function moneyToCents(value: string): bigint {
  const normalized = parseSignedMoney(value);
  const negative = normalized.startsWith('-');
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [whole, frac] = unsigned.split('.');
  const cents = BigInt(whole) * 100n + BigInt(frac);
  return negative ? -cents : cents;
}

export function centsToMoney(cents: bigint): string {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${neg ? '-' : ''}${whole}.${frac}`;
}

export function addMoney(a: string, b: string): string {
  return centsToMoney(moneyToCents(a) + moneyToCents(b));
}

export function subMoney(a: string, b: string): string {
  return centsToMoney(moneyToCents(a) - moneyToCents(b));
}

export function compareMoney(a: string, b: string): -1 | 0 | 1 {
  const ca = moneyToCents(a);
  const cb = moneyToCents(b);
  if (ca < cb) return -1;
  if (ca > cb) return 1;
  return 0;
}

export function isPositiveMoney(value: string): boolean {
  return moneyToCents(value) > 0n;
}

export function asMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '0.00';
  return parseMoney(value);
}

export function multiplyMoneyByRate(
  amount: string,
  rate: string | number,
): string {
  // Some drivers (sqlite in e2e tests) return decimal columns as
  // numbers instead of strings — normalize before parsing.
  const rateText = String(rate);
  if (!/^\d+(\.\d{1,10})?$/.test(rateText))
    throw new Error('Invalid exchange rate');
  const [whole, fraction = ''] = rateText.split('.');
  const scaledRate =
    BigInt(whole) * 10_000_000_000n +
    BigInt((fraction + '0000000000').slice(0, 10));
  return centsToMoney(
    (moneyToCents(amount) * scaledRate + 5_000_000_000n) / 10_000_000_000n,
  );
}
