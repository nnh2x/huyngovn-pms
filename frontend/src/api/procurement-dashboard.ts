import { apiFetch } from './client';
import type { ProcurementDashboard } from '../types/procurement-dashboard';

export function getProcurementDashboard(
  token: string,
): Promise<ProcurementDashboard> {
  return apiFetch('/procurement-dashboard', { token });
}