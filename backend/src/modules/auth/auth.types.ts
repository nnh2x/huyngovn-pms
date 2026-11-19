export type UserRole = 'platform_admin' | 'buyer' | 'supplier';

export type JwtPayload = {
  sub: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};