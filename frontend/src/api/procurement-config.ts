import { apiFetch } from './client';

export type ProcurementConfig = {
  defaultCurrency: string;
  defaultPaymentTermsDays: number;
  defaultIncoterm: string;
  defaultTaxRatePercent: number;
};

export function getProcurementConfig(token: string): Promise<ProcurementConfig> {
  return apiFetch('/procurement-config', { token });
}

export function patchProcurementConfig(
  token: string,
  body: Partial<ProcurementConfig>,
): Promise<ProcurementConfig> {
  return apiFetch('/procurement-config', {
    token,
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}