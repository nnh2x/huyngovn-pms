import { apiFetch } from './client';

export type UnitOfMeasure = {
  id: string;
  code: string;
  name: string;
  decimalPrecision: number;
  status: string;
};

export function listUnitsOfMeasure(token: string): Promise<UnitOfMeasure[]> {
  return apiFetch('/units-of-measure', { token });
}

export function createUnitOfMeasure(
  token: string,
  body: { code: string; name: string; decimalPrecision?: number },
): Promise<UnitOfMeasure> {
  return apiFetch('/units-of-measure', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}