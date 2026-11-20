import { BadRequestException } from '@nestjs/common';
import { addMoney, asMoney, parseMoney } from '../../common/money';
import { resolveLineAmount } from '../purchase-requisitions/line-amount';

export type QuoteLineInput = {
  unitPrice: string;
  quantity?: string;
  taxAmount?: string;
  lineTotal?: string;
};

export function computeQuoteLineTotal(input: QuoteLineInput): string {
  const unitPrice = parseMoney(input.unitPrice, 'unitPrice');
  const qty = input.quantity ?? '1.0000';
  const base = resolveLineAmount({
    amount: unitPrice,
    quantity: qty,
    unitPrice: input.unitPrice,
  });
  const tax = parseMoney(input.taxAmount ?? '0.00', 'taxAmount');
  const total = addMoney(asMoney(base), tax);
  if (input.lineTotal != null) {
    const expected = asMoney(total);
    if (parseMoney(input.lineTotal) !== expected) {
      throw new BadRequestException(
        'Line total must equal quantity × unit price + tax',
      );
    }
  }
  return asMoney(total);
}
