import { BadRequestException } from '@nestjs/common';
import {
  addMoney,
  asMoney,
  compareMoney,
  parseMoney,
} from '../../common/money';

export type LineAmountInput = {
  amount: string;
  quantity?: string | null;
  unitPrice?: string | null;
};

export function resolveLineAmount(input: LineAmountInput): string {
  const amount = parseMoney(input.amount);
  if (input.quantity != null && input.unitPrice != null) {
    assertQuantity(input.quantity);
    parseMoney(input.unitPrice, 'unitPrice');
    const expected = centsFromParts(input.quantity, input.unitPrice);
    if (compareMoney(amount, expected) !== 0) {
      throw new BadRequestException(
        'Line amount must equal quantity × unit price when both are provided',
      );
    }
    return asMoney(amount);
  }
  return asMoney(amount);
}

const QTY_RE = /^\d+(\.\d{1,4})?$/;

function assertQuantity(qty: string): void {
  const trimmed = qty.trim();
  if (!QTY_RE.test(trimmed)) {
    throw new BadRequestException('Invalid quantity');
  }
}

function centsFromParts(qty: string, unitPrice: string): string {
  const [qWhole, qFrac = ''] = qty.split('.');
  const qDigits = qFrac.padEnd(4, '0').slice(0, 4);
  const qtyScaled = BigInt(qWhole + qDigits);
  const [pWhole, pFrac = ''] = unitPrice.split('.');
  const priceCents = BigInt(pWhole + pFrac.padEnd(2, '0').slice(0, 2));
  const product = (qtyScaled * priceCents) / 10000n;
  const whole = product / 100n;
  const frac = (product % 100n).toString().padStart(2, '0');
  return `${whole}.${frac}`;
}

export function quantityTimesPrice(
  quantity: string,
  unitPrice: string,
): string {
  assertQuantity(quantity);
  parseMoney(unitPrice, 'unitPrice');
  return centsFromParts(quantity, unitPrice);
}

export function sumLineAmounts(amounts: string[]): string {
  return amounts.reduce((acc, value) => addMoney(acc, asMoney(value)), '0.00');
}
