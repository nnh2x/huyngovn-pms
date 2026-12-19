export type CompanySize = 'small' | 'medium' | 'large' | 'enterprise';
export type DataVolume = 'light' | 'standard' | 'enterprise';

export type VolumePlan = {
  departments: number;
  suppliers: number;
  items: number;
  locations: number;
  purchaseRequisitions: number;
  rfqs: number;
  purchaseOrders: number;
};

/**
 * Resource caps for a public trial job. The spec volumes are a reference;
 * the backend keeps generation inside what one API process can finish
 * without blocking other tenants. AI may propose less, never more.
 */
export const VOLUME_CAPS: Record<DataVolume, VolumePlan> = {
  light: {
    departments: 5,
    suppliers: 8,
    items: 24,
    locations: 3,
    purchaseRequisitions: 18,
    rfqs: 6,
    purchaseOrders: 8,
  },
  standard: {
    departments: 8,
    suppliers: 16,
    items: 48,
    locations: 6,
    purchaseRequisitions: 36,
    rfqs: 12,
    purchaseOrders: 16,
  },
  enterprise: {
    departments: 12,
    suppliers: 24,
    items: 80,
    locations: 8,
    purchaseRequisitions: 48,
    rfqs: 16,
    purchaseOrders: 24,
  },
};

export function normalizeVolume(value: string | undefined): DataVolume {
  if (value === 'standard' || value === 'enterprise' || value === 'light') {
    return value;
  }
  return 'light';
}

export function normalizeCompanySize(value: string | undefined): CompanySize {
  if (
    value === 'small' ||
    value === 'medium' ||
    value === 'large' ||
    value === 'enterprise'
  ) {
    return value;
  }
  return 'medium';
}

export function volumePlan(volume: DataVolume): VolumePlan {
  return { ...VOLUME_CAPS[volume] };
}

export function clampHistoricalYears(value: number | undefined): number {
  if (!Number.isFinite(value)) return 3;
  return Math.min(3, Math.max(1, Math.trunc(value as number)));
}
