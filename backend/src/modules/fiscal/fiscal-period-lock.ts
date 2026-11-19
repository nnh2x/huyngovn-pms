import { BadRequestException } from '@nestjs/common';
import type { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import type { FiscalYear } from '../../database/entities/fiscal-year.entity';

export function assertFiscalPeriodOpenForDate(
  year: FiscalYear,
  periods: FiscalPeriod[],
  isoDate: string,
): FiscalPeriod {
  if (year.status === 'closed') {
    throw new BadRequestException('Fiscal year is closed');
  }
  const period = periods.find(
    (p) => isoDate >= p.startsOn && isoDate <= p.endsOn,
  );
  if (!period) {
    throw new BadRequestException('No fiscal period for date');
  }
  if (period.status === 'closed') {
    throw new BadRequestException('Fiscal period is closed');
  }
  return period;
}
