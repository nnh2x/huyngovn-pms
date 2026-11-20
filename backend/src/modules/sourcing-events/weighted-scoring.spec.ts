import {
  assertWeightsSumTo100,
  computeWeightedTotal,
  effectiveScore,
} from './weighted-scoring';

describe('weighted-scoring', () => {
  it('rejects weights not summing to 100', () => {
    expect(() => assertWeightsSumTo100(['60', '30'])).toThrow();
    expect(() => assertWeightsSumTo100(['60', '40'])).not.toThrow();
  });

  it('zeroes noncompliant technical scores', () => {
    expect(effectiveScore('90', false)).toBe(0);
    expect(effectiveScore('90', true)).toBe(90);
  });

  it('computes reproducible weighted total', () => {
    const total = computeWeightedTotal(
      [
        { criterionKey: 'price', weightPercent: '60' },
        { criterionKey: 'lead_time', weightPercent: '40' },
      ],
      [
        { criterionKey: 'price', score: '80' },
        { criterionKey: 'lead_time', score: '50' },
      ],
    );
    expect(total).toBe('68.00');
  });
});
