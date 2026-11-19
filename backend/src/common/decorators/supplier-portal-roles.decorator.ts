import { SetMetadata } from '@nestjs/common';
import type { SupplierPortalRole } from '../../modules/auth/supplier-portal.types';

export const SUPPLIER_PORTAL_ROLES_KEY = 'supplier_portal_roles';

export const SupplierPortalRoles = (...roles: SupplierPortalRole[]) =>
  SetMetadata(SUPPLIER_PORTAL_ROLES_KEY, roles);
