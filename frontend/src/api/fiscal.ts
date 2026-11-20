import { apiFetch } from './client';

export type FiscalPeriod = {
  id: string;
  periodNumber: number;
  status: 'open' | 'closed';
  startDate: string;
  endDate: string;
};

export type FiscalYear = {
  id: string;
  code: string;
  name: string;
  periods: FiscalPeriod[];
};

export function listFiscalYears(token: string): Promise<FiscalYear[]> {
  return apiFetch('/fiscal/years', { token });
}

export function createFiscalYear(
  token: string,
  body: { code: string; startsOn: string; endsOn: string },
): Promise<FiscalYear> {
  return apiFetch('/fiscal/years', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}