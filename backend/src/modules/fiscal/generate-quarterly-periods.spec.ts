import { generateQuarterlyPeriods } from './generate-quarterly-periods';

describe('generateQuarterlyPeriods', () => {
  it('builds four quarters covering 12 months from the start month', () => {
    const periods = generateQuarterlyPeriods('fy-1', 'YE2027', '2027-01-10');
    expect(periods).toHaveLength(4);
    expect(periods.map((p) => p.code)).toEqual([
      'YE2027-Q1',
      'YE2027-Q2',
      'YE2027-Q3',
      'YE2027-Q4',
    ]);
    expect(periods.map((p) => p.granularity)).toEqual([
      'quarter',
      'quarter',
      'quarter',
      'quarter',
    ]);
    expect(periods.map((p) => p.periodIndex)).toEqual([1, 2, 3, 4]);
    expect(periods[0]).toMatchObject({
      startsOn: '2027-01-01',
      endsOn: '2027-03-31',
    });
    expect(periods[1]).toMatchObject({
      startsOn: '2027-04-01',
      endsOn: '2027-06-30',
    });
    expect(periods[3]).toMatchObject({
      startsOn: '2027-10-01',
      endsOn: '2027-12-31',
    });
  });
});
