import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';
import { NumberSequence } from '../../database/entities/number-sequence.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';

@Injectable()
export class SequencesService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async next(
    user: RequestUser,
    sequenceKey: string,
    opts?: { tenantId?: string },
  ): Promise<{ sequenceKey: string; value: number; tenantId: string | null }> {
    const tenantId = this.resolveTenantId(user, opts?.tenantId);
    if (tenantId) {
      assertTenantAccess(tenantId, user);
    }

    const value = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(NumberSequence);
      const where =
        tenantId === null
          ? { tenantId: IsNull(), sequenceKey }
          : { tenantId, sequenceKey };

      let row = await repo.findOne({ where });
      if (!row) {
        row = repo.create({ tenantId, sequenceKey, lastValue: 0 });
      }
      row.lastValue += 1;
      await repo.save(row);
      return row.lastValue;
    });

    return { sequenceKey, value, tenantId };
  }

  private resolveTenantId(
    user: RequestUser,
    requested?: string,
  ): string | null {
    if (user.role === 'platform_admin') {
      return requested ?? null;
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    return user.tenantId;
  }
}
