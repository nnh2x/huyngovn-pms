import { assertFiscalPeriodOpenForDate } from './fiscal-period-lock';
import type { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import type { FiscalYear } from '../../database/entities/fiscal-year.entity';

describe('fiscal period lock', () => {
  const year = { status: 'open' } as FiscalYear;
  const periods = [
    {
      code: 'M01',
      startsOn: '2025-01-01',
      endsOn: '2025-01-31',
      status: 'closed',
    },
    {
      code: 'M02',
      startsOn: '2025-02-01',
      endsOn: '2025-02-28',
      status: 'open',
    },
  ] as FiscalPeriod[];

  it('blocks closed period', () => {
    expect(() =>
      assertFiscalPeriodOpenForDate(year, periods, '2025-01-15'),
    ).toThrow();
  });

  it('allows open period', () => {
    const p = assertFiscalPeriodOpenForDate(year, periods, '2025-02-10');
    expect(p.code).toBe('M02');
  });
});
