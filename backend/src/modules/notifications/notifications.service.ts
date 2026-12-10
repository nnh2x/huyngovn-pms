import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import { OutboxMessage } from '../../database/entities/outbox-message.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { ListNotificationInboxQueryDto } from './dto/list-notification-inbox-query.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(InAppNotification)
    private readonly inbox: Repository<InAppNotification>,
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    private readonly outbox: OutboxService,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private titleForEvent(eventType: string): string {
    return eventType
      .replace(/[._]/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  private async resolveTenantId(row: OutboxMessage): Promise<string | null> {
    const p = row.payload;
    if (typeof p.buyerTenantId === 'string') return p.buyerTenantId;
    if (typeof p.tenantId === 'string') return p.tenantId;
    if (typeof p.purchaseOrderId === 'string') {
      const po = await this.orders.findOne({
        where: { id: p.purchaseOrderId },
      });
      return po?.tenantId ?? null;
    }
    return null;
  }

  async processOutboxBatch(
    user: RequestUser,
    limit = 25,
  ): Promise<{ processed: number; sent: number; failed: number }> {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const pending = await this.outbox.listPending(limit);
    let sent = 0;
    let failed = 0;
    for (const row of pending) {
      try {
        const tenantId = await this.resolveTenantId(row);
        if (!tenantId) {
          await this.outbox.markFailed(row.id, 'Missing tenant in payload');
          failed += 1;
          continue;
        }
        if (user.role === 'buyer' && user.tenantId !== tenantId) {
          continue;
        }
        const existing = await this.inbox.findOne({
          where: { sourceOutboxId: row.id },
        });
        if (!existing) {
          await this.inbox.save(
            this.inbox.create({
              tenantId,
              recipientUserId: null,
              eventType: row.eventType,
              title: this.titleForEvent(row.eventType),
              body: `Outbox event ${row.eventType}`,
              payload: row.payload,
              sourceOutboxId: row.id,
              readAt: null,
            }),
          );
        }
        await this.outbox.markSent(row.id);
        sent += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'process failed';
        await this.outbox.markFailed(row.id, msg);
        failed += 1;
      }
    }
    return { processed: pending.length, sent, failed };
  }

  async listInbox(
    user: RequestUser,
    query: ListNotificationInboxQueryDto,
  ): Promise<PaginatedResult<InAppNotification>> {
    const tenantId = this.requireTenant(user);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.inbox
      .createQueryBuilder('n')
      .where('n.tenant_id = :tenantId', { tenantId })
      .andWhere('(n.recipient_user_id IS NULL OR n.recipient_user_id = :uid)', {
        uid: user.sub,
      })
      .orderBy('n.createdAt', 'DESC');
    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search}%`;
      qb.andWhere('(LOWER(n.title) LIKE LOWER(:search) OR LOWER(n.body) LIKE LOWER(:search) OR LOWER(n.event_type) LIKE LOWER(:search))', { search: pattern });
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(data, total, page, limit);
  }

  async markRead(user: RequestUser, id: string): Promise<InAppNotification> {
    const tenantId = this.requireTenant(user);
    const row = await this.inbox.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Notification not found');
    row.readAt = new Date();
    return this.inbox.save(row);
  }
}
