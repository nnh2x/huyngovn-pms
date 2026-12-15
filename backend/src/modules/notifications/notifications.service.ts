import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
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

/** Domain key -> event_type prefixes (system = everything else). */
const DOMAIN_EVENT_PREFIXES: Record<string, string[]> = {
  approval: ['approval.'],
  sourcing: ['sourcing_event.', 'supplier_quotation.'],
  purchase_order: ['purchase_order.', 'goods_receipt.', 'goods_return.'],
  finance: ['payment_request.', 'supplier_invoice.'],
  information: ['information_survey.'],
};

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
      qb.andWhere(
        '(LOWER(n.title) LIKE LOWER(:search) OR LOWER(n.body) LIKE LOWER(:search) OR LOWER(n.event_type) LIKE LOWER(:search))',
        { search: pattern },
      );
    }
    if (query.status === 'unread') {
      qb.andWhere('n.read_at IS NULL');
    }
    const domainPrefixes = query.type
      ? DOMAIN_EVENT_PREFIXES[query.type]
      : undefined;
    if (query.type === 'system') {
      const allPrefixes = Object.values(DOMAIN_EVENT_PREFIXES).flat();
      const params: Record<string, string> = {};
      const clauses = allPrefixes.map((prefix, i) => {
        params[`sys${i}`] = `${prefix}%`;
        return `n.event_type LIKE :sys${i}`;
      });
      qb.andWhere(`NOT (${clauses.join(' OR ')})`, params);
    } else if (domainPrefixes?.length) {
      const params: Record<string, string> = {};
      const clauses = domainPrefixes.map((prefix, i) => {
        params[`dom${i}`] = `${prefix}%`;
        return `n.event_type LIKE :dom${i}`;
      });
      qb.andWhere(`(${clauses.join(' OR ')})`, params);
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(data, total, page, limit);
  }

  /** Unread total for the current user (same tenant/recipient scope as
   * listInbox, independent of search/type filters). */
  async countUnread(user: RequestUser): Promise<{ unreadCount: number }> {
    const tenantId = this.requireTenant(user);
    const unreadCount = await this.inbox.count({
      where: [
        { tenantId, recipientUserId: user.sub, readAt: IsNull() },
        { tenantId, recipientUserId: IsNull(), readAt: IsNull() },
      ],
    });
    return { unreadCount };
  }

  /** Marks every inbox notification visible to this user as read. */
  async markAllRead(user: RequestUser): Promise<{ updated: number }> {
    const tenantId = this.requireTenant(user);
    const result = await this.inbox
      .createQueryBuilder()
      .update(InAppNotification)
      .set({ readAt: () => 'NOW()' })
      .where('tenant_id = :tenantId', { tenantId })
      .andWhere('(recipient_user_id IS NULL OR recipient_user_id = :uid)', {
        uid: user.sub,
      })
      .andWhere('read_at IS NULL')
      .execute();
    return { updated: result.affected ?? 0 };
  }

  async markRead(user: RequestUser, id: string): Promise<InAppNotification> {
    const tenantId = this.requireTenant(user);
    const row = await this.inbox.findOne({ where: { id, tenantId } });
    // User-targeted rows are private; broadcast rows (recipient null) are
    // shared by the tenant, matching listInbox visibility.
    if (!row || (row.recipientUserId && row.recipientUserId !== user.sub)) {
      throw new NotFoundException('Notification not found');
    }
    row.readAt = new Date();
    return this.inbox.save(row);
  }
}
