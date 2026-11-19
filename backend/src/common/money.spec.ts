import { addMoney, compareMoney, parseMoney, subMoney } from './money';

describe('money', () => {
  it('parses and normalizes amounts', () => {
    expect(parseMoney('10')).toBe('10.00');
    expect(parseMoney('10.5')).toBe('10.50');
  });

  it('adds and subtracts without float drift', () => {
    expect(addMoney('100.00', '0.01')).toBe('100.01');
    expect(subMoney('100.00', '0.01')).toBe('99.99');
  });

  it('compares amounts', () => {
    expect(compareMoney('1.00', '2.00')).toBe(-1);
    expect(compareMoney('2.00', '2.00')).toBe(0);
  });
});