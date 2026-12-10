import type { SupplierPortalRole } from './supplier-portal.types';

export type UserRole = 'platform_admin' | 'buyer' | 'supplier';

export type JwtPayload = {
  sub: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  mustChangePassword?: boolean;
  supplierPortalRole?: SupplierPortalRole | null;
};

export type { SupplierPortalRole };

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  mustChangePassword?: boolean;
  aiResponse?: string | null;
};
