import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { asMoney, subMoney } from '../../common/money';
import { BudgetRelease } from '../../database/entities/budget-release.entity';
import { PoAmendmentEvent } from '../../database/entities/po-amendment-event.entity';
import { PoAmendmentRequestLine } from '../../database/entities/po-amendment-request-line.entity';
import { PoAmendmentRequest } from '../../database/entities/po-amendment-request.entity';
import { PoBudgetCommitment } from '../../database/entities/po-budget-commitment.entity';
import { PurchaseOrderIssuedVersion } from '../../database/entities/purchase-order-issued-version.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';

export type PoChangeTimelineEntry = {
  occurredAt: Date;
  kind: string;
  actorUserId: string | null;
  summary: string;
  amendmentId: string | null;
  budgetReleaseId: string | null;
  metadata: Record<string, unknown> | null;
};

@Injectable()
export class PoChangeHistoryService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderIssuedVersion)
    private readonly issuedVersions: Repository<PurchaseOrderIssuedVersion>,
    @InjectRepository(PoAmendmentRequest)
    private readonly amendments: Repository<PoAmendmentRequest>,
    @InjectRepository(PoAmendmentRequestLine)
    private readonly amendmentLines: Repository<PoAmendmentRequestLine>,
    @InjectRepository(PoAmendmentEvent)
    private readonly amendmentEvents: Repository<PoAmendmentEvent>,
    @InjectRepository(PoBudgetCommitment)
    private readonly commitments: Repository<PoBudgetCommitment>,
    @InjectRepository(BudgetRelease)
    private readonly budgetReleases: Repository<BudgetRelease>,
  ) {}

  private async loadOrder(
    purchaseOrderId: string,
    user: RequestUser,
  ): Promise<PurchaseOrder> {
    if (user.role === 'supplier') {
      if (!user.tenantId) throw new ForbiddenException();
      const order = await this.orders.findOne({
        where: { id: purchaseOrderId, supplierTenantId: user.tenantId },
      });
      if (!order || order.status !== 'issued') {
        throw new NotFoundException('Purchase order not found');
      }
      return order;
    }
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId: user.tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    return order;
  }

  async listAmendmentEvents(amendmentId: string, user: RequestUser) {
    const amendment = await this.amendments.findOne({
      where: { id: amendmentId },
    });
    if (!amendment) throw new NotFoundException('PO amendment not found');
    await this.loadOrder(amendment.purchaseOrderId, user);
    return this.amendmentEvents.find({
      where: { poAmendmentRequestId: amendmentId },
      order: { createdAt: 'ASC' },
    });
  }

  async getChangeHistory(purchaseOrderId: string, user: RequestUser) {
    const order = await this.loadOrder(purchaseOrderId, user);
    const tenantId = order.tenantId;
    const includeBudget =
      user.role === 'buyer' || user.role === 'platform_admin';

    const versions = await this.issuedVersions.find({
      where: { purchaseOrderId, tenantId },
      order: { versionNumber: 'ASC' },
    });

    const amendmentRows = await this.amendments.find({
      where: { purchaseOrderId, tenantId },
      order: { amendmentNumber: 'ASC' },
    });
    const amendmentIds = amendmentRows.map((row) => row.id);
    const lineRows =
      amendmentIds.length > 0
        ? await this.amendmentLines.find({
            where: { poAmendmentRequestId: In(amendmentIds) },
            order: { createdAt: 'ASC' },
          })
        : [];
    const eventRows =
      amendmentIds.length > 0
        ? await this.amendmentEvents.find({
            where: { poAmendmentRequestId: In(amendmentIds) },
            order: { createdAt: 'ASC' },
          })
        : [];

    let budgetReleases: BudgetRelease[] = [];
    if (includeBudget) {
      const commitmentRows = await this.commitments.find({
        where: { tenantId, purchaseOrderId },
      });
      const commitmentIds = commitmentRows.map((row) => row.id);
      if (commitmentIds.length > 0) {
        budgetReleases = await this.budgetReleases.find({
          where: { tenantId, poBudgetCommitmentId: In(commitmentIds) },
          order: { createdAt: 'ASC' },
        });
      }
    }

    const linesByAmendment = new Map<string, PoAmendmentRequestLine[]>();
    for (const line of lineRows) {
      const bucket = linesByAmendment.get(line.poAmendmentRequestId) ?? [];
      bucket.push(line);
      linesByAmendment.set(line.poAmendmentRequestId, bucket);
    }

    const eventsByAmendment = new Map<string, PoAmendmentEvent[]>();
    for (const event of eventRows) {
      const bucket = eventsByAmendment.get(event.poAmendmentRequestId) ?? [];
      bucket.push(event);
      eventsByAmendment.set(event.poAmendmentRequestId, bucket);
    }

    const amendments = amendmentRows.map((row) => ({
      id: row.id,
      amendmentNumber: row.amendmentNumber,
      status: row.status,
      reason: row.reason,
      paymentTerms: row.paymentTerms,
      baselineTotalAmount: asMoney(row.baselineTotalAmount),
      proposedTotalAmount: asMoney(row.proposedTotalAmount),
      budgetDeltaAmount: subMoney(
        asMoney(row.baselineTotalAmount),
        asMoney(row.proposedTotalAmount),
      ),
      approvalInstanceId: row.approvalInstanceId,
      supplierStatus: row.supplierStatus,
      appliedAt: row.appliedAt,
      createdAt: row.createdAt,
      lines: (linesByAmendment.get(row.id) ?? []).map((line) => ({
        id: line.id,
        purchaseOrderLineId: line.purchaseOrderLineId,
        baseline: {
          quantity: line.baselineQuantity,
          unitPrice: asMoney(line.baselineUnitPrice),
          lineTotal: asMoney(line.baselineLineTotal),
        },
        proposed: {
          quantity: line.proposedQuantity,
          unitPrice: asMoney(line.proposedUnitPrice),
          lineTotal: asMoney(line.proposedLineTotal),
        },
      })),
      events: eventsByAmendment.get(row.id) ?? [],
    }));

    const cancellation =
      order.status === 'cancelled' || order.cancelledAt
        ? {
            cancelledAt: order.cancelledAt,
            reason: order.cancellationReason,
            cancelIdempotencyKey: order.cancelIdempotencyKey,
          }
        : null;

    const timeline: PoChangeTimelineEntry[] = [];

    for (const version of versions) {
      timeline.push({
        occurredAt: version.issuedAt,
        kind: 'issued_version',
        actorUserId: version.issuedByUserId,
        summary: `Issued version ${version.versionNumber}`,
        amendmentId: null,
        budgetReleaseId: null,
        metadata: {
          versionNumber: version.versionNumber,
          totalAmount: asMoney(version.totalAmount),
          paymentTerms: version.paymentTerms,
        },
      });
    }

    for (const row of amendmentRows) {
      timeline.push({
        occurredAt: row.createdAt,
        kind: 'amendment_created',
        actorUserId: row.createdByUserId,
        summary: `Amendment #${row.amendmentNumber} created`,
        amendmentId: row.id,
        budgetReleaseId: null,
        metadata: { reason: row.reason, status: row.status },
      });
      for (const event of eventsByAmendment.get(row.id) ?? []) {
        timeline.push({
          occurredAt: event.createdAt,
          kind: `amendment_${event.eventType}`,
          actorUserId: event.actorUserId,
          summary: `Amendment #${row.amendmentNumber}: ${event.eventType}`,
          amendmentId: row.id,
          budgetReleaseId: null,
          metadata: { note: event.note },
        });
      }
      if (row.appliedAt) {
        timeline.push({
          occurredAt: row.appliedAt,
          kind: 'amendment_applied',
          actorUserId: null,
          summary: `Amendment #${row.amendmentNumber} applied`,
          amendmentId: row.id,
          budgetReleaseId: null,
          metadata: {
            baselineTotalAmount: asMoney(row.baselineTotalAmount),
            proposedTotalAmount: asMoney(row.proposedTotalAmount),
          },
        });
      }
    }

    if (cancellation?.cancelledAt) {
      timeline.push({
        occurredAt: cancellation.cancelledAt,
        kind: 'purchase_order_cancelled',
        actorUserId: null,
        summary: 'Purchase order cancelled',
        amendmentId: null,
        budgetReleaseId: null,
        metadata: { reason: cancellation.reason },
      });
    }

    if (includeBudget) {
      for (const release of budgetReleases) {
        timeline.push({
          occurredAt: release.createdAt,
          kind: 'budget_release',
          actorUserId: null,
          summary: `Budget released ${asMoney(release.amount)}`,
          amendmentId: null,
          budgetReleaseId: release.id,
          metadata: {
            amount: asMoney(release.amount),
            reason: release.reason,
            poBudgetCommitmentId: release.poBudgetCommitmentId,
          },
        });
      }
    }

    timeline.sort(
      (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
    );

    return {
      purchaseOrderId,
      documentNumber: order.documentNumber,
      currentStatus: order.status,
      issuedVersions: versions.map((v) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        totalAmount: asMoney(v.totalAmount),
        paymentTerms: v.paymentTerms,
        issuedAt: v.issuedAt,
        issuedByUserId: v.issuedByUserId,
      })),
      cancellation,
      amendments,
      budgetReleases: includeBudget
        ? budgetReleases.map((r) => ({
            id: r.id,
            poBudgetCommitmentId: r.poBudgetCommitmentId,
            amount: asMoney(r.amount),
            reason: r.reason,
            createdAt: r.createdAt,
          }))
        : [],
      timeline,
    };
  }
}