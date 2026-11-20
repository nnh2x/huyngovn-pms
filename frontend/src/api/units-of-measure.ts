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

export function updateUnitOfMeasure(
  token: string,
  id: string,
  body: { name?: string; status?: 'active' | 'inactive' },
): Promise<UnitOfMeasure> {
  return apiFetch(`/units-of-measure/${id}`, {
    token,
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export type UomConversion = {
  id: string;
  fromUomId: string;
  toUomId: string;
  factor: string;
};

export function listUomConversions(token: string): Promise<UomConversion[]> {
  return apiFetch('/units-of-measure/conversions', { token });
}

export function createUomConversion(
  token: string,
  body: { fromUomId: string; toUomId: string; factor: number },
): Promise<UomConversion> {
  return apiFetch('/units-of-measure/conversions', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}