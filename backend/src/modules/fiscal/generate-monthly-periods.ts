/** Build 12 monthly periods covering [startsOn, endsOn] inclusive start month. */
export function generateMonthlyPeriods(
  fiscalYearId: string,
  yearCode: string,
  startsOn: string,
): Array<{
  fiscalYearId: string;
  code: string;
  granularity: 'month';
  periodIndex: number;
  startsOn: string;
  endsOn: string;
  status: 'open';
}> {
  const start = new Date(`${startsOn}T00:00:00Z`);
  const periods = [];
  for (let i = 0; i < 12; i += 1) {
    const monthStart = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1),
    );
    const monthEnd = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0),
    );
    const idx = i + 1;
    periods.push({
      fiscalYearId,
      code: `${yearCode}-M${String(idx).padStart(2, '0')}`,
      granularity: 'month' as const,
      periodIndex: idx,
      startsOn: monthStart.toISOString().slice(0, 10),
      endsOn: monthEnd.toISOString().slice(0, 10),
      status: 'open' as const,
    });
  }
  return periods;
}
