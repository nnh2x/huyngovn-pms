import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { AuditEvent } from '../../database/entities/audit-event.entity';
import type { RequestUser } from '../auth/jwt.strategy';

export type AuditLogInput = {
  tenantId?: string | null;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown> | null;
};

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditEvent)
    private readonly events: Repository<AuditEvent>,
  ) {}

  async log(input: AuditLogInput): Promise<AuditEvent> {
    const row = this.events.create({
      tenantId: input.tenantId ?? null,
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      metadata: input.metadata ?? null,
    });
    return this.events.save(row);
  }

  async listForUser(
    user: RequestUser,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<AuditEvent>> {
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.events
      .createQueryBuilder('a')
      .orderBy('a.createdAt', 'DESC');

    if (user.role !== 'platform_admin') {
      if (!user.tenantId) {
        return toPaginatedResult([], 0, page, limit);
      }
      qb.where('a.tenant_id = :tenantId', { tenantId: user.tenantId });
    }

    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(data, total, page, limit);
  }
}
