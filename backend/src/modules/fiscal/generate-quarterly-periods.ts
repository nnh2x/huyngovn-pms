/** Build 4 quarterly periods covering the 12 months from startsOn's month. */
export function generateQuarterlyPeriods(
  fiscalYearId: string,
  yearCode: string,
  startsOn: string,
): Array<{
  fiscalYearId: string;
  code: string;
  granularity: 'quarter';
  periodIndex: number;
  startsOn: string;
  endsOn: string;
  status: 'open';
}> {
  const start = new Date(`${startsOn}T00:00:00Z`);
  const periods = [];
  for (let i = 0; i < 4; i += 1) {
    const quarterStart = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i * 3, 1),
    );
    const quarterEnd = new Date(
      Date.UTC(
        quarterStart.getUTCFullYear(),
        quarterStart.getUTCMonth() + 3,
        0,
      ),
    );
    const idx = i + 1;
    periods.push({
      fiscalYearId,
      code: `${yearCode}-Q${idx}`,
      granularity: 'quarter' as const,
      periodIndex: idx,
      startsOn: quarterStart.toISOString().slice(0, 10),
      endsOn: quarterEnd.toISOString().slice(0, 10),
      status: 'open' as const,
    });
  }
  return periods;
}
