import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import {
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { ListAuditEventsQueryDto } from './dto/list-audit-events-query.dto';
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

  /** Recent events of one action (oldest first). The metadata column is
   * simple-json (text), so filtering happens in memory over the bounded
   * time window — used by auth anti-spam checks. */
  async recentEvents(
    action: string,
    since: Date,
  ): Promise<
    Array<{ metadata: Record<string, unknown> | null; createdAt: Date }>
  > {
    const rows = await this.events.find({
      where: { action, createdAt: MoreThan(since) },
      select: ['metadata', 'createdAt'],
      order: { createdAt: 'ASC' },
    });
    return rows.map((row) => ({
      metadata: row.metadata,
      createdAt: new Date(row.createdAt),
    }));
  }

  async countRecent(
    action: string,
    since: Date,
    match: (metadata: Record<string, unknown> | null) => boolean,
  ): Promise<number> {
    const rows = await this.recentEvents(action, since);
    return rows.filter((row) => match(row.metadata)).length;
  }

  async listForUser(
    user: RequestUser,
    query: ListAuditEventsQueryDto,
  ): Promise<PaginatedResult<AuditEvent>> {
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.events.createQueryBuilder('a');

    if (user.role !== 'platform_admin') {
      if (!user.tenantId) {
        return toPaginatedResult([], 0, page, limit);
      }
      qb.where('a.tenant_id = :tenantId', { tenantId: user.tenantId });
    }

    if (query.resourceType) {
      qb.andWhere('a.resource_type = :resourceType', {
        resourceType: query.resourceType,
      });
    }
    if (query.resourceId) {
      qb.andWhere('a.resource_id = :resourceId', {
        resourceId: query.resourceId,
      });
    }
    if (query.action) {
      qb.andWhere('a.action = :action', { action: query.action });
    }
    if (query.createdFrom) {
      qb.andWhere('a.created_at >= :createdFrom', {
        createdFrom: new Date(query.createdFrom),
      });
    }
    if (query.createdTo) {
      qb.andWhere('a.created_at <= :createdTo', {
        createdTo: new Date(query.createdTo),
      });
    }

    qb.orderBy('a.createdAt', 'DESC');
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(data, total, page, limit);
  }

  async documentHistory(
    user: RequestUser,
    resourceType: string,
    resourceId: string,
  ): Promise<AuditEvent[]> {
    const result = await this.listForUser(user, {
      page: 1,
      limit: 200,
      resourceType,
      resourceId,
    });
    return [...result.data].reverse();
  }
}
