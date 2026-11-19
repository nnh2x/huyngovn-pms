import { ForbiddenException } from '@nestjs/common';
import type { RequestUser } from '../auth/jwt.strategy';

export function assertTenantAccess(tenantId: string, user: RequestUser): void {
  if (user.role === 'platform_admin') return;
  if (user.tenantId !== tenantId) {
    throw new ForbiddenException('Cross-tenant access denied');
  }
}
