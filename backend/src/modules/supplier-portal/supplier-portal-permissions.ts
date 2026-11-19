import type { SupplierPortalRole } from '../auth/supplier-portal.types';

export function canSupplierPortalWriteProfile(
  role: SupplierPortalRole,
): boolean {
  return role === 'admin' || role === 'sales';
}

export function canSupplierPortalManageTeam(role: SupplierPortalRole): boolean {
  return role === 'admin';
}
