import { BadRequestException } from '@nestjs/common';

export function quantityUnits(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  if (!/^\d+$/.test(whole) || !/^\d{0,4}$/.test(fraction)) {
    throw new BadRequestException('Invalid delivery quantity precision');
  }
  return BigInt(whole) * 10_000n + BigInt((fraction + '0000').slice(0, 4));
}
