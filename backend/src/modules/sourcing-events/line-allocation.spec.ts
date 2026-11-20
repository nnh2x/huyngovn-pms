import {
  assertAllocationWithinRemaining,
  remainingLineAmount,
} from './line-allocation';

describe('sourcing line allocation', () => {
  it('computes remaining', () => {
    expect(remainingLineAmount('1000.00', '250.00')).toBe('750.00');
  });

  it('rejects over-allocation', () => {
    expect(() =>
      assertAllocationWithinRemaining('100.00', '80.00', '30.00'),
    ).toThrow(/exceeds remaining/);
  });

  it('allows exact remaining', () => {
    expect(() =>
      assertAllocationWithinRemaining('100.00', '40.00', '60.00'),
    ).not.toThrow();
  });
});
