import {
  computeAvailability,
  hasSufficientAvailable,
} from './compute-availability';

describe('compute-availability', () => {
  it('subtracts holds from allocated', () => {
    const snap = computeAvailability({
      allocatedAmount: '1000.00',
      reservedAmount: '100.00',
      committedAmount: '200.00',
      consumedAmount: '50.00',
    });
    expect(snap.availableAmount).toBe('650.00');
  });

  it('detects sufficient available', () => {
    const snap = computeAvailability({
      allocatedAmount: '100.00',
      reservedAmount: '0',
      committedAmount: '0',
      consumedAmount: '0',
    });
    expect(hasSufficientAvailable(snap, '99.99')).toBe(true);
    expect(hasSufficientAvailable(snap, '100.01')).toBe(false);
  });
});
