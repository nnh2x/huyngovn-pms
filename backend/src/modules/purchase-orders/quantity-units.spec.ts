import { quantityUnits } from './quantity-units';

describe('quantityUnits', () => {
  it('converts decimal quantities to exact four-place units', () => {
    expect(quantityUnits('12')).toBe(120000n);
    expect(quantityUnits('0.0001')).toBe(1n);
    expect(quantityUnits('2.3100')).toBe(23100n);
  });

  it('rejects values beyond the database quantity precision', () => {
    expect(() => quantityUnits('1.00001')).toThrow(
      'Invalid delivery quantity precision',
    );
  });
});
