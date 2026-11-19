import { ForbiddenException } from '@nestjs/common';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from './tenant-access';

describe('assertTenantAccess', () => {
  it('denies cross-tenant access for buyer', () => {
    const user: RequestUser = {
      sub: 'u1',
      email: 'b@t.test',
      role: 'buyer',
      tenantId: 'tenant-a',
    };
    expect(() => assertTenantAccess('tenant-b', user)).toThrow(
      ForbiddenException,
    );
  });

  it('allows platform_admin any tenant id', () => {
    const user: RequestUser = {
      sub: 'admin',
      email: 'a@test',
      role: 'platform_admin',
      tenantId: null,
    };
    expect(() => assertTenantAccess('any-uuid', user)).not.toThrow();
  });
});
