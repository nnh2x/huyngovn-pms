import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull, QueryFailedError } from 'typeorm';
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
    opts?: { tenantId?: string; allowCrossTenant?: boolean },
  ): Promise<{ sequenceKey: string; value: number; tenantId: string | null }> {
    const tenantId = this.resolveTenantId(
      user,
      opts?.tenantId,
      opts?.allowCrossTenant,
    );
    if (tenantId && !opts?.allowCrossTenant) {
      assertTenantAccess(tenantId, user);
    }

    // Retry whole transaction on unique races when two callers create
    // the sequence row for a tenant at the same time.
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const value = await this.dataSource.transaction(async (manager) => {
          const repo = manager.getRepository(NumberSequence);
          const where =
            tenantId === null
              ? { tenantId: IsNull(), sequenceKey }
              : { tenantId, sequenceKey };

          // Pessimistic locks are unsupported on the sqlite test
          // driver; unique-constraint retries below still guard the
          // create race there (same pattern as writeLockOption
          // helpers in the domain services).
          const lockOption =
            this.dataSource.options.type === 'postgres'
              ? { lock: { mode: 'pessimistic_write' as const } }
              : {};
          let row = await repo.findOne({ where, ...lockOption });
          if (!row) {
            row = repo.create({ tenantId, sequenceKey, lastValue: 0 });
          }
          row.lastValue += 1;
          await repo.save(row);
          return row.lastValue;
        });
        return { sequenceKey, value, tenantId };
      } catch (err) {
        lastError = err;
        const code =
          err instanceof QueryFailedError
            ? (err.driverError as { code?: string } | undefined)?.code
            : undefined;
        if (code !== '23505') throw err;
      }
    }
    throw lastError;
  }

  private resolveTenantId(
    user: RequestUser,
    requested?: string,
    allowCrossTenant?: boolean,
  ): string | null {
    if (user.role === 'platform_admin') {
      return requested ?? null;
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    // Trusted server-side calls (e.g. supplier quotations numbering
    // under the buyer tenant) may explicitly scope the sequence to
    // another tenant; client-facing endpoints do not pass this flag.
    if (allowCrossTenant && requested) {
      return requested;
    }
    return user.tenantId;
  }
}
