import { ForbiddenException } from '@nestjs/common';
import type { RequestUser } from '../auth/jwt.strategy';

function resolveTenantForProfile(
  user: RequestUser,
  requested?: string,
): string {
  if (user.role === 'platform_admin') {
    if (!requested) throw new ForbiddenException('tenantId is required');
    return requested;
  }
  if (!user.tenantId) throw new ForbiddenException('Tenant context required');
  if (requested && requested !== user.tenantId) {
    throw new ForbiddenException('Cross-tenant access denied');
  }
  return user.tenantId;
}

describe('company profile tenant resolution', () => {
  const buyer: RequestUser = {
    sub: 'u1',
    email: 'b@t.com',
    role: 'buyer',
    tenantId: 't1',
  };

  it('uses buyer tenant when no override', () => {
    expect(resolveTenantForProfile(buyer)).toBe('t1');
  });

  it('rejects cross-tenant override', () => {
    expect(() => resolveTenantForProfile(buyer, 't2')).toThrow(
      ForbiddenException,
    );
  });
});
