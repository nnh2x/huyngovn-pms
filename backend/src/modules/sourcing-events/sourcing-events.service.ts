import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  isPositiveMoney,
  parseMoney,
  subMoney,
} from '../../common/money';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { SourcingEventAttachment } from '../../database/entities/sourcing-event-attachment.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { User } from '../../database/entities/user.entity';
import { UserSourcingEventPin } from '../../database/entities/user-sourcing-event-pin.entity';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ApprovalInstanceEvent } from '../../database/entities/approval-instance-event.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { AuditEvent } from '../../database/entities/audit-event.entity';
import { OutboxMessage } from '../../database/entities/outbox-message.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { SequencesService } from '../common-services/sequences.service';
import { ApprovalInstancesService } from '../approval-instances/approval-instances.service';
import { ApprovalWorkflowsService } from '../approval-workflows/approval-workflows.service';
import { RfqRequirementsService } from '../information-survey/services/rfq-requirements.service';
import { ProcurementTermsService } from '../procurement-terms/procurement-terms.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateSourcingEventDto } from './dto/create-sourcing-event.dto';
import type { CancelSourcingEventDto } from './dto/cancel-sourcing-event.dto';
import { assertRfqMutable } from './rfq-cancellation';
import {
  assertAllocationWithinRemaining,
  remainingLineAmount,
} from './line-allocation';

type SourcedTotalRow = {
  purchaseRequisitionLineId: string;
  total: string | null;
};

type CancellationExecuteOptions = {
  tenantId: string;
  auditActorUserId: string;
  cancelledByUserId: string;
  approvedByUserId?: string | null;
  approvedAt?: Date | null;
  approvalInstanceId?: string | null;
  reasonCode: string;
  internalRemark?: string | null;
  supplierMessage?: string | null;
  cancellationRequestId: string;
  requestedByUserId?: string | null;
  requestedAt?: Date | null;
};

@Injectable()
export class SourcingEventsService {
  constructor(
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(SourcingEventAttachment)
    private readonly eventAttachments: Repository<SourcingEventAttachment>,
    @InjectRepository(PurchaseRequisition)
    private readonly prs: Repository<PurchaseRequisition>,
    @InjectRepository(PurchaseRequisitionLine)
    private readonly prLines: Repository<PurchaseRequisitionLine>,
    @InjectRepository(StoredDocument)
    private readonly storedDocuments: Repository<StoredDocument>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(EmployeeProfile)
    private readonly employeeProfiles: Repository<EmployeeProfile>,
    @InjectRepository(UserSourcingEventPin)
    private readonly eventPins: Repository<UserSourcingEventPin>,
    @InjectRepository(ApprovalInstance)
    private readonly approvalInstancesRows: Repository<ApprovalInstance>,
    @InjectRepository(ApprovalInstanceEvent)
    private readonly approvalInstanceEvents: Repository<ApprovalInstanceEvent>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly rfqRequirements: RfqRequirementsService,
    private readonly procurementTerms: ProcurementTermsService,
    private readonly approvalInstances: ApprovalInstancesService,
    private readonly approvalWorkflows: ApprovalWorkflowsService,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  /**
   * Display summary for a user id (creator attribution): email/role from
   * `users`, full name/job title from the linked employee profile when
   * one exists. Only non-sensitive fields are selected.
   */
  private async resolveUserSummary(userId: string) {
    const account = await this.users.findOne({
      where: { id: userId },
      select: ['id', 'email', 'role'],
    });
    if (!account) return null;
    const profile = await this.employeeProfiles.findOne({
      where: { userId },
      select: ['fullName', 'jobTitle'],
    });
    return {
      id: account.id,
      email: account.email,
      role: account.role,
      name: profile?.fullName ?? null,
      jobTitle: profile?.jobTitle ?? null,
    };
  }

  async create(dto: CreateSourcingEventDto, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    if (dto.eventType === 'rfp' && !dto.evaluationCriteria?.trim()) {
      throw new BadRequestException(
        'Evaluation criteria is required for RFP events',
      );
    }

    const existing = await this.events.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      return this.get(existing.id, user);
    }

    const deadline = new Date(dto.responseDeadline);
    if (Number.isNaN(deadline.getTime())) {
      throw new BadRequestException('Invalid response deadline');
    }
    const responseStartAt = dto.responseStartAt
      ? new Date(dto.responseStartAt)
      : null;
    if (responseStartAt) {
      if (Number.isNaN(responseStartAt.getTime())) {
        throw new BadRequestException('Invalid response start time');
      }
      if (responseStartAt >= deadline) {
        throw new BadRequestException(
          'Response start must be before the response deadline',
        );
      }
    }

    const lineIds = dto.lines.map((l) => l.purchaseRequisitionLineId);
    if (new Set(lineIds).size !== lineIds.length) {
      throw new BadRequestException('Duplicate purchase requisition line');
    }

    for (const line of dto.lines) {
      const amount = parseMoney(line.amount);
      if (!isPositiveMoney(amount)) {
        throw new BadRequestException('Line allocation must be positive');
      }
    }

    const seq = await this.sequences.next(user, 'sourcing_event');
    const prefix = dto.eventType === 'rfq' ? 'RFQ' : 'RFP';
    const documentNumber = `${prefix}-${String(seq.value).padStart(6, '0')}`;

    const createdId = await this.dataSource.transaction(async (manager) => {
      const prLineRepo = manager.getRepository(PurchaseRequisitionLine);
      const prRepo = manager.getRepository(PurchaseRequisition);
      const lines = await prLineRepo.find({
        where: { tenantId, id: In(lineIds) },
      });
      if (lines.length !== lineIds.length) {
        throw new BadRequestException('Purchase requisition line not found');
      }

      const prIds = [...new Set(lines.map((l) => l.purchaseRequisitionId))];
      const prs = await prRepo.find({
        where: { tenantId, id: In(prIds) },
      });
      const prById = new Map(prs.map((p) => [p.id, p]));
      const today = new Date().toISOString().slice(0, 10);
      for (const pr of prs) {
        if (pr.status !== 'approved') {
          throw new BadRequestException(
            'Only approved purchase requisitions can be sourced',
          );
        }
        if (pr.expiresAt && pr.expiresAt < today) {
          throw new BadRequestException('Purchase requisition has expired');
        }
        if (pr.cancellationApprovalStatus === 'pending') {
          throw new BadRequestException(
            'Purchase requisition cancellation is pending approval',
          );
        }
      }

      const sourcedRows: SourcedTotalRow[] = await manager
        .getRepository(SourcingEventLine)
        .createQueryBuilder('sel')
        .innerJoin(SourcingEvent, 'se', 'se.id = sel.sourcing_event_id')
        .select('sel.purchase_requisition_line_id', 'purchaseRequisitionLineId')
        .addSelect('SUM(sel.amount)', 'total')
        .where('sel.tenant_id = :tenantId', { tenantId })
        .andWhere('se.status IN (:...statuses)', {
          statuses: ['draft', 'sent'],
        })
        .andWhere('sel.purchase_requisition_line_id IN (:...lineIds)', {
          lineIds,
        })
        .groupBy('sel.purchase_requisition_line_id')
        .getRawMany();

      const sourcedByLine = new Map(
        sourcedRows.map((r) => [
          r.purchaseRequisitionLineId,
          asMoney(parseMoney(r.total ?? '0')),
        ]),
      );

      const amountByLineId = new Map(
        dto.lines.map((l) => [
          l.purchaseRequisitionLineId,
          parseMoney(l.amount),
        ]),
      );

      for (const line of lines) {
        const requested = amountByLineId.get(line.id);
        if (!requested) continue;
        const already = sourcedByLine.get(line.id) ?? '0.00';
        try {
          assertAllocationWithinRemaining(
            subMoney(
              asMoney(line.amount),
              asMoney(line.cancelledAmount ?? '0'),
            ),
            already,
            requested,
          );
        } catch {
          throw new BadRequestException(
            'Line allocation exceeds remaining PR line amount',
          );
        }
      }

      if (dto.attachments?.length) {
        const docIds = dto.attachments.map((a) => a.storedDocumentId);
        if (new Set(docIds).size !== docIds.length) {
          throw new BadRequestException('Duplicate attachment document');
        }
        const docs = await manager.getRepository(StoredDocument).find({
          where: { tenantId, id: In(docIds) },
        });
        if (docs.length !== docIds.length) {
          throw new BadRequestException('Stored document not found');
        }
      }

      const paymentTermIds = [
        ...new Set([
          ...(dto.paymentTermIds ?? []),
          ...(dto.paymentTermId ? [dto.paymentTermId] : []),
        ]),
      ];
      const deliveryTermIds = [
        ...new Set([
          ...(dto.deliveryTermIds ?? []),
          ...(dto.deliveryTermId ? [dto.deliveryTermId] : []),
        ]),
      ];
      const paymentTermsSnapshot = paymentTermIds.length
        ? await this.procurementTerms.resolvePaymentSnapshots(
            tenantId,
            paymentTermIds,
            {
              isRequired: dto.paymentTermRequired ?? true,
              isNegotiable: dto.paymentTermNegotiable ?? true,
              allowDeviation: dto.paymentTermAllowDeviation ?? true,
            },
          )
        : null;
      const deliveryTermsSnapshot = deliveryTermIds.length
        ? await this.procurementTerms.resolveDeliverySnapshots(
            tenantId,
            deliveryTermIds,
            {
              isRequired: dto.deliveryTermRequired ?? true,
              isNegotiable: dto.deliveryTermNegotiable ?? true,
              allowDeviation: dto.deliveryTermAllowDeviation ?? true,
            },
          )
        : null;

      const event = await manager.getRepository(SourcingEvent).save(
        manager.getRepository(SourcingEvent).create({
          tenantId,
          documentNumber,
          eventType: dto.eventType,
          status: 'draft',
          title: dto.title.trim(),
          responseDeadline: deadline,
          responseStartAt,
          paymentTermsSnapshot,
          deliveryTermsSnapshot,
          sourcingCriteria: dto.sourcingCriteria?.trim() ?? null,
          evaluationCriteria: dto.evaluationCriteria?.trim() ?? null,
          idempotencyKey: dto.idempotencyKey,
          createdByUserId: user.sub,
        }),
      );

      for (const input of dto.lines) {
        const line = lines.find(
          (l) => l.id === input.purchaseRequisitionLineId,
        )!;
        const pr = prById.get(line.purchaseRequisitionId);
        if (!pr)
          throw new BadRequestException('Purchase requisition not found');
        const savedLine = await manager.getRepository(SourcingEventLine).save(
          manager.getRepository(SourcingEventLine).create({
            tenantId,
            sourcingEventId: event.id,
            purchaseRequisitionId: line.purchaseRequisitionId,
            purchaseRequisitionLineId: line.id,
            amount: parseMoney(input.amount),
            deliveryTermsSnapshot: input.deliveryTermId
              ? await this.procurementTerms.resolveDeliverySnapshot(
                  tenantId,
                  input.deliveryTermId,
                  {
                    isRequired: dto.deliveryTermRequired ?? true,
                    isNegotiable: dto.deliveryTermNegotiable ?? true,
                    allowDeviation: dto.deliveryTermAllowDeviation ?? true,
                  },
                )
              : deliveryTermsSnapshot,
          }),
        );
        // Inherit per-PR-line RFQ requirements as an immutable snapshot.
        await this.rfqRequirements.inheritForRfqLine(
          manager,
          tenantId,
          savedLine,
          [line.id],
          user.sub,
        );
        // Buyer-selected templates on this RFQ line (chosen at creation).
        if (input.rfqRequirements?.length) {
          await this.rfqRequirements.createSnapshotsForRfqLine(
            manager,
            tenantId,
            savedLine,
            input.rfqRequirements,
            user,
          );
        }
      }

      for (const att of dto.attachments ?? []) {
        await manager.getRepository(SourcingEventAttachment).save(
          manager.getRepository(SourcingEventAttachment).create({
            tenantId,
            sourcingEventId: event.id,
            storedDocumentId: att.storedDocumentId,
            label: att.label?.trim() ?? null,
          }),
        );
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'sourcing_event.created',
        resourceType: 'sourcing_event',
        resourceId: event.id,
      });

      return event.id;
    });

    return this.get(createdId, user);
  }

  async list(
    user: RequestUser,
    page = 1,
    limit = 20,
    search?: string,
    eventType?: string,
  ): Promise<{
    data: Array<SourcingEvent & { pinnedByMe: boolean }>;
    meta: { total: number; page: number; limit: number };
  }> {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const q = search?.trim();
    const filtered = () => {
      const qb = this.events
        .createQueryBuilder('e')
        .where('e.tenantId = :tenantId', { tenantId });
      if (eventType) {
        qb.andWhere('e.eventType = :eventType', { eventType });
      }
      if (q) {
        qb.andWhere('(e.documentNumber ILIKE :q OR e.title ILIKE :q)', {
          q: `%${q}%`,
        });
      }
      return qb;
    };
    // The current user's own priority pins float to the top (most recently
    // pinned first), then the plain newest-first order fills the page.
    // Everyone else sees the unchanged order — pins are per-user.
    const pinnedEvents = await filtered()
      .innerJoin(
        UserSourcingEventPin,
        'pin',
        'pin.sourcing_event_id = e.id AND pin.user_id = :uid',
        { uid: user.sub },
      )
      .orderBy('pin.createdAt', 'DESC')
      .getMany();
    const pinnedIds = new Set(pinnedEvents.map((event) => event.id));
    const total = await filtered().getCount();
    const offset = (page - 1) * limit;
    const pagePinned =
      offset < pinnedEvents.length
        ? pinnedEvents.slice(offset, offset + limit)
        : [];
    let pageRest: SourcingEvent[] = [];
    const remaining = limit - pagePinned.length;
    if (remaining > 0) {
      pageRest = await filtered()
        .leftJoin(
          UserSourcingEventPin,
          'pin',
          'pin.sourcing_event_id = e.id AND pin.user_id = :uid',
          { uid: user.sub },
        )
        .andWhere('pin.id IS NULL')
        .orderBy('e.createdAt', 'DESC')
        .skip(Math.max(0, offset - pinnedEvents.length))
        .take(remaining)
        .getMany();
    }
    const pageEvents = [...pagePinned, ...pageRest];
    for (let i = 0; i < pageEvents.length; i += 1) {
      if (pageEvents[i].cancellationApprovalStatus === 'pending') {
        pageEvents[i] = await this.syncCancellationIfNeeded(
          pageEvents[i],
          user,
        );
      }
    }
    const data = pageEvents.map((event) => ({
      ...event,
      pinnedByMe: pinnedIds.has(event.id),
    }));
    return { data, meta: { total, page, limit } };
  }

  /** Toggles the current user's personal priority pin on one event. */
  async togglePin(eventId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    const existing = await this.eventPins.findOne({
      where: { userId: user.sub, sourcingEventId: eventId },
    });
    if (existing) {
      await this.eventPins.remove(existing);
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'sourcing_event.unpinned',
        resourceType: 'sourcing_event',
        resourceId: eventId,
      });
      return { sourcingEventId: eventId, pinned: false };
    }
    await this.eventPins.save(
      this.eventPins.create({
        tenantId,
        userId: user.sub,
        sourcingEventId: eventId,
      }),
    );
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_event.pinned',
      resourceType: 'sourcing_event',
      resourceId: eventId,
    });
    return { sourcingEventId: eventId, pinned: true };
  }

  async openQuotations(eventId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }

    const loaded = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!loaded) throw new NotFoundException('Sourcing event not found');
    const event = await this.syncCancellationIfNeeded(loaded, user);
    assertRfqMutable(event);

    if (!event.quotationsOpenedAt) {
      const openedAt = new Date();
      event.quotationsOpenedAt = openedAt;
      await this.events.save(event);
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'sourcing_event.quotations_opened',
        resourceType: 'sourcing_event',
        resourceId: eventId,
        metadata: { quotationsOpenedAt: openedAt.toISOString() },
      });
    }

    return {
      sourcingEventId: event.id,
      quotationsOpenedAt: event.quotationsOpenedAt,
    };
  }

  /**
   * RFQ closure (rfq_supplier.md §15): an RFQ may close only when its
   * award is approved, every RFQ item is allocated, and every award
   * allocation has been converted into a purchase order line. Closing
   * freezes the event (assertRfqMutable rejects 'closed'), records
   * who/when and the approved award, and is idempotent. Delivery and
   * payment completion of the POs are NOT closure prerequisites.
   */
  async closeEvent(eventId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (event.status === 'closed') {
      return this.get(eventId, user);
    }
    assertRfqMutable(event);

    const award = await this.dataSource
      .getRepository(SourcingEventAward)
      .findOne({
        where: { sourcingEventId: eventId, tenantId, status: 'approved' },
      });
    if (!award) {
      throw new BadRequestException(
        'Approved award is required before closing the RFQ',
      );
    }

    const eventLines = await this.eventLines.find({
      where: { sourcingEventId: eventId, tenantId },
    });
    const awardLines = await this.dataSource
      .getRepository(SourcingEventAwardLine)
      .find({ where: { awardId: award.id, tenantId } });
    const allocatedLineIds = new Set(
      awardLines.map((l) => l.sourcingEventLineId),
    );
    const unallocated = eventLines.filter((l) => !allocatedLineIds.has(l.id));
    const duplicated = awardLines.length !== allocatedLineIds.size;
    if (eventLines.length === 0 || unallocated.length > 0 || duplicated) {
      throw new BadRequestException(
        'All RFQ items must be allocated exactly once before closing the RFQ',
      );
    }

    const orders = await this.dataSource.getRepository(PurchaseOrder).find({
      where: { sourcingEventId: eventId, tenantId },
    });
    const activeOrderIds = orders
      .filter((o) => o.status !== 'cancelled')
      .map((o) => o.id);
    const poLines = activeOrderIds.length
      ? await this.dataSource.getRepository(PurchaseOrderLine).find({
          where: { purchaseOrderId: In(activeOrderIds), tenantId },
        })
      : [];
    const coveredAwardLineIds = new Set(
      poLines
        .map((l) => l.sourcingEventAwardLineId)
        .filter((v): v is string => Boolean(v)),
    );
    const missingPoLines = awardLines.filter(
      (l) => !coveredAwardLineIds.has(l.id),
    );
    if (missingPoLines.length > 0) {
      throw new BadRequestException(
        `Purchase orders are not fully generated for this award (${missingPoLines.length} allocation(s) missing)`,
      );
    }

    const closedAt = new Date();
    event.status = 'closed';
    event.closedAt = closedAt;
    event.closedByUserId = user.sub;
    event.closedAwardId = award.id;
    await this.events.save(event);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_event.closed',
      resourceType: 'sourcing_event',
      resourceId: eventId,
      metadata: {
        awardId: award.id,
        awardDocumentNumber: award.documentNumber,
        purchaseOrderCount: activeOrderIds.length,
        closedAt: closedAt.toISOString(),
      },
    });

    return this.get(eventId, user);
  }

  /**
   * Centralized RFQ cancellation analysis (single source of truth for
   * the preview endpoint, the cancel endpoint and the approval sync).
   * Read-only: it never writes. Callers re-run it inside the
   * cancellation transaction so a stale preview cannot slip through.
   *
   * PR allocations are amount-based: eligible-line computation counts
   * this event's lines while the event is draft/sent, so cancelling
   * (or simply leaving draft/sent during a pending approval) restores
   * exactly those amounts — mirrored here per PR item. Budget
   * reservations live at PR level and never move to the RFQ, so a
   * pre-PO cancellation posts no budget reversal; the amounts are
   * reported explicitly for the impact dialog.
   */
  private async buildCancellationImpact(
    event: SourcingEvent,
    manager: EntityManager,
    user?: RequestUser,
  ) {
    const tenantId = event.tenantId;
    const lines = await manager.find(SourcingEventLine, {
      where: { sourcingEventId: event.id, tenantId },
      order: { createdAt: 'ASC' },
    });
    const prIds = [...new Set(lines.map((l) => l.purchaseRequisitionId))];
    const prs = prIds.length
      ? await manager.find(PurchaseRequisition, {
          where: { id: In(prIds), tenantId },
        })
      : [];
    const prById = new Map(prs.map((pr) => [pr.id, pr]));
    const prLineIds = lines.map((l) => l.purchaseRequisitionLineId);
    const prLines = prLineIds.length
      ? await manager.find(PurchaseRequisitionLine, {
          where: { id: In(prLineIds), tenantId },
        })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const itemIds = [
      ...new Set(
        prLines
          .map((l) => l.itemMasterId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const items = itemIds.length
      ? await manager.find(ItemMaster, {
          where: { id: In(itemIds), tenantId },
        })
      : [];
    const itemById = new Map(items.map((i) => [i.id, i]));

    // Total sourced per PR line across live (draft/sent) events —
    // the same computation behind listEligibleLines.
    const sourcedByLine = new Map<string, string>();
    if (prLineIds.length) {
      const sourcedRows = await manager
        .createQueryBuilder(SourcingEventLine, 'sel')
        .innerJoin(SourcingEvent, 'se', 'se.id = sel.sourcing_event_id')
        .select('sel.purchase_requisition_line_id', 'purchaseRequisitionLineId')
        .addSelect('SUM(sel.amount)', 'total')
        .where('sel.tenant_id = :tenantId', { tenantId })
        .andWhere('se.status IN (:...statuses)', {
          statuses: ['draft', 'sent'],
        })
        .andWhere('sel.purchase_requisition_line_id IN (:...lineIds)', {
          lineIds: prLineIds,
        })
        .groupBy('sel.purchase_requisition_line_id')
        .getRawMany<SourcedTotalRow>();
      for (const row of sourcedRows) {
        sourcedByLine.set(
          row.purchaseRequisitionLineId,
          asMoney(parseMoney(row.total ?? '0')),
        );
      }
    }

    const quantityForAmount = (
      prLine: PurchaseRequisitionLine | undefined,
      amount: string,
    ): string | null => {
      if (!prLine?.quantity || !prLine.amount) return null;
      const lineAmount = Number(prLine.amount);
      if (!lineAmount) return null;
      const qty = (Number(prLine.quantity) * Number(amount)) / lineAmount;
      return parseFloat(qty.toFixed(6)).toString();
    };

    const relatedPrItems = lines.map((sel) => {
      const prLine = prLineById.get(sel.purchaseRequisitionLineId);
      const pr = prById.get(sel.purchaseRequisitionId);
      const item = prLine?.itemMasterId
        ? itemById.get(prLine.itemMasterId)
        : undefined;
      const allocatedAmount = asMoney(sel.amount);
      const already = sourcedByLine.get(sel.purchaseRequisitionLineId);
      const remainingNow = prLine
        ? remainingLineAmount(
            subMoney(
              asMoney(prLine.amount),
              asMoney(prLine.cancelledAmount ?? '0'),
            ),
            already ?? allocatedAmount,
          )
        : '0.00';
      let availableAfter = addMoney(remainingNow, allocatedAmount);
      if (
        prLine &&
        compareMoney(parseMoney(availableAfter), parseMoney(prLine.amount)) > 0
      ) {
        availableAfter = asMoney(prLine.amount);
      }
      return {
        purchaseRequisitionId: sel.purchaseRequisitionId,
        purchaseRequisitionCode: pr?.documentNumber ?? null,
        purchaseRequisitionLineId: sel.purchaseRequisitionLineId,
        lineNumber: prLine?.lineNumber ?? null,
        itemCode: item?.itemCode ?? null,
        itemName: item?.name ?? null,
        allocatedAmount,
        restoredAmount: allocatedAmount,
        availableAmountAfter: availableAfter,
        allocatedQuantity: quantityForAmount(prLine, allocatedAmount),
        restoredQuantity: quantityForAmount(prLine, allocatedAmount),
        availableQuantityAfter: quantityForAmount(prLine, availableAfter),
        currency: pr?.currency ?? 'VND',
      };
    });

    const totalAllocated = relatedPrItems.reduce(
      (acc, row) => addMoney(acc, row.allocatedAmount),
      '0.00',
    );

    const invitations = await manager.find(SourcingEventSupplierInvitation, {
      where: { sourcingEventId: event.id, tenantId },
    });
    const quotations = await manager.find(SupplierQuotation, {
      where: { sourcingEventId: event.id },
    });

    const supplierTenantIds = [
      ...new Set([
        ...invitations.map((i) => i.supplierTenantId),
        ...quotations.map((q) => q.supplierTenantId),
      ]),
    ];
    const supplierTenants = supplierTenantIds.length
      ? await manager.find(Tenant, {
          where: { id: In(supplierTenantIds) },
        })
      : [];
    const supplierNameByTenant = new Map(
      supplierTenants.map((t) => [t.id, t.name]),
    );
    const supplierMap = new Map<
      string,
      {
        supplierTenantId: string;
        supplierName: string | null;
        invitationId: string | null;
        invitationStatus: string | null;
        quotationDocumentNumbers: string[];
      }
    >();
    for (const inv of invitations) {
      if (!supplierMap.has(inv.supplierTenantId)) {
        supplierMap.set(inv.supplierTenantId, {
          supplierTenantId: inv.supplierTenantId,
          supplierName: supplierNameByTenant.get(inv.supplierTenantId) ?? null,
          invitationId: inv.id,
          invitationStatus: inv.status,
          quotationDocumentNumbers: [],
        });
      }
    }
    for (const quote of quotations) {
      const entry =
        supplierMap.get(quote.supplierTenantId) ??
        ({
          supplierTenantId: quote.supplierTenantId,
          supplierName:
            supplierNameByTenant.get(quote.supplierTenantId) ?? null,
          invitationId: null,
          invitationStatus: null,
          quotationDocumentNumbers: [],
        } satisfies {
          supplierTenantId: string;
          supplierName: string | null;
          invitationId: string | null;
          invitationStatus: string | null;
          quotationDocumentNumbers: string[];
        });
      if (quote.status === 'draft' || quote.status === 'submitted') {
        entry.quotationDocumentNumbers.push(quote.documentNumber);
      }
      supplierMap.set(quote.supplierTenantId, entry);
    }
    const affectedSuppliers = [...supplierMap.values()];

    const award = await manager.findOne(SourcingEventAward, {
      where: { sourcingEventId: event.id, tenantId },
    });
    const relatedAwards = award
      ? [
          {
            id: award.id,
            documentNumber: award.documentNumber,
            status: award.status,
            totalAwardedAmount: asMoney(award.totalAwardedAmount),
          },
        ]
      : [];

    const purchaseOrders = await manager.find(PurchaseOrder, {
      where: { sourcingEventId: event.id, tenantId },
    });
    const relatedPOs = purchaseOrders.map((po) => ({
      id: po.id,
      documentNumber: po.documentNumber,
      status: po.status,
      totalAmount: asMoney(po.totalAmount),
    }));
    const activePOs = purchaseOrders.filter((po) => po.status !== 'cancelled');

    const reservations = prIds.length
      ? await manager.find(PrBudgetReservation, {
          where: {
            purchaseRequisitionId: In(prIds),
            tenantId,
            status: 'active',
          },
        })
      : [];
    const currentReservedAmount = reservations.reduce(
      (acc, row) => addMoney(acc, asMoney(row.amount)),
      '0.00',
    );

    const acceptedQuotations = quotations.filter(
      (q) => q.buyerDecision === 'accepted' && q.status !== 'cancelled',
    );
    const submittedQuotations = quotations.filter(
      (q) => q.status === 'submitted',
    );
    const negotiatingQuotations = quotations.filter(
      (q) => q.negotiationStatus === 'negotiating',
    );

    const blockingReasons: string[] = [];
    if (event.status === 'cancelled') blockingReasons.push('ALREADY_CANCELLED');
    if (event.status === 'closed') blockingReasons.push('ALREADY_CLOSED');
    if (activePOs.length > 0) blockingReasons.push('PURCHASE_ORDERS_EXIST');
    if (award?.status === 'approved') blockingReasons.push('AWARD_APPROVED');

    const warnings: string[] = [];
    // An accepted quotation is only a price selection: cancelling the
    // RFQ invalidates every live quotation (accepted included), so it
    // warns instead of blocking. Only obligations that cannot be
    // undone by the cancellation itself (live POs, approved award)
    // block above.
    if (acceptedQuotations.length > 0) warnings.push('HAS_ACCEPTED_QUOTATIONS');
    if (submittedQuotations.length > 0)
      warnings.push('HAS_SUBMITTED_QUOTATIONS');
    if (negotiatingQuotations.length > 0)
      warnings.push('HAS_ACTIVE_NEGOTIATIONS');
    if (award?.status === 'draft') warnings.push('DRAFT_AWARD_EXISTS');
    if (event.quotationsOpenedAt) warnings.push('QUOTATIONS_OPENED');
    if (isPositiveMoney(currentReservedAmount))
      warnings.push('BUDGET_RESERVATION_KEPT_AT_PR');
    if (purchaseOrders.some((po) => po.status === 'cancelled'))
      warnings.push('CANCELLED_POS_IGNORED');

    const orgUnitId = prs.find((pr) => pr.orgUnitId)?.orgUnitId ?? null;
    let approvalRequirement: {
      required: boolean;
      workflowId: string | null;
      workflowName: string | null;
    } = { required: false, workflowId: null, workflowName: null };
    if (user) {
      try {
        const workflow = await this.approvalWorkflows.match(
          {
            documentType: 'cancellation',
            amount: totalAllocated,
            orgUnitId: orgUnitId ?? undefined,
          },
          user,
        );
        if (workflow) {
          approvalRequirement = {
            required: true,
            workflowId: workflow.id,
            workflowName: workflow.name,
          };
        }
      } catch {
        approvalRequirement = {
          required: false,
          workflowId: null,
          workflowName: null,
        };
      }
    }

    const currency = prs[0]?.currency ?? 'VND';
    return {
      sourcingEventId: event.id,
      documentNumber: event.documentNumber,
      title: event.title,
      status: event.status,
      eligible: blockingReasons.length === 0,
      blockingReasons,
      warnings,
      relatedPrs: prs.map((pr) => ({
        id: pr.id,
        documentNumber: pr.documentNumber,
        status: pr.status,
        currency: pr.currency,
        orgUnitId: pr.orgUnitId,
        requestedByUserId: pr.requestedByUserId,
        createdByUserId: pr.createdByUserId,
      })),
      relatedPrItems,
      quantityToRestoreAmount: totalAllocated,
      affectedSuppliers,
      affectedQuotations: quotations.map((q) => ({
        id: q.id,
        documentNumber: q.documentNumber,
        supplierTenantId: q.supplierTenantId,
        status: q.status,
        buyerDecision: q.buyerDecision,
        negotiationStatus: q.negotiationStatus,
        revisionNumber: q.revisionNumber,
      })),
      affectedNegotiations: {
        count: negotiatingQuotations.length,
        quotationIds: negotiatingQuotations.map((q) => q.id),
      },
      relatedAwards,
      relatedPOs,
      budget: {
        currency,
        heldAt: 'purchase_requisition' as const,
        currentReservedAmount,
        reversalAmount: '0.00',
        restorationAmount: '0.00',
        releaseAmount: '0.00',
        remainingReservationAmount: currentReservedAmount,
        restoredAllocationAmount: totalAllocated,
      },
      currency,
      approvalRequirement,
      counts: {
        relatedPrs: prs.length,
        relatedPrItems: relatedPrItems.length,
        affectedSuppliers: affectedSuppliers.length,
        submittedQuotations: submittedQuotations.length,
        acceptedQuotations: acceptedQuotations.length,
        draftQuotations: quotations.filter((q) => q.status === 'draft').length,
        negotiatingQuotations: negotiatingQuotations.length,
        affectedQuotations: quotations.length,
        relatedAwards: relatedAwards.length,
        relatedPOs: relatedPOs.length,
        activePOs: activePOs.length,
      },
    };
  }

  /** GET /sourcing-events/:id/cancellation-impact — read-only preview. */
  async getCancellationImpact(eventId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const loaded = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!loaded) throw new NotFoundException('Sourcing event not found');
    const event = await this.syncCancellationIfNeeded(loaded, user);
    const impact = await this.buildCancellationImpact(
      event,
      this.dataSource.manager,
      user,
    );
    return {
      ...impact,
      cancellationApprovalStatus: event.cancellationApprovalStatus,
      cancellationPending: event.cancellationApprovalStatus === 'pending',
      alreadyCancelled: event.status === 'cancelled',
    };
  }

  /**
   * POST /sourcing-events/:id/cancel — enterprise RFQ cancellation.
   * With an active `cancellation` approval workflow the request goes
   * to pending approval first (nothing is restored yet); without one
   * it executes immediately. Idempotent: retrying a cancelled RFQ or
   * an already-pending request returns the current state unchanged.
   */
  async cancel(
    eventId: string,
    dto: CancelSourcingEventDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const reasonCode = dto.reasonCode?.trim();
    if (!reasonCode) {
      throw new BadRequestException('Cancellation reason code is required');
    }
    const internalRemark = dto.internalRemark?.trim() || null;
    const supplierMessage = dto.supplierMessage?.trim() || null;

    const loaded = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!loaded) throw new NotFoundException('Sourcing event not found');
    const event = await this.syncCancellationIfNeeded(loaded, user);

    if (event.status === 'closed') {
      throw new BadRequestException('RFQ has been closed');
    }
    if (event.status === 'cancelled') {
      return {
        sourcingEventId: eventId,
        status: 'cancelled' as const,
        cancellationStatus: 'cancelled' as const,
        previousStatus: event.previousStatus,
        cancellationRequestId: event.cancellationRequestId,
        cancelledAt: event.cancelledAt,
        reasonCode: event.cancellationReasonCode,
        cancelledQuotations: 0,
        revokedInvitations: 0,
        cancelledAward: false,
        notifiedSuppliers: 0,
        notifiedInternalUsers: 0,
        alreadyCancelled: true,
        alreadyPending: false,
      };
    }
    if (event.cancellationApprovalStatus === 'pending') {
      return {
        sourcingEventId: eventId,
        status: event.status,
        cancellationStatus: 'pending_approval' as const,
        previousStatus: null,
        cancellationRequestId: event.cancellationRequestId,
        approvalInstanceId: event.cancellationApprovalInstanceId,
        cancelledAt: null,
        reasonCode: event.cancellationReasonCode,
        cancelledQuotations: 0,
        revokedInvitations: 0,
        cancelledAward: false,
        notifiedSuppliers: 0,
        notifiedInternalUsers: 0,
        alreadyCancelled: false,
        alreadyPending: true,
      };
    }

    const impact = await this.buildCancellationImpact(
      event,
      this.dataSource.manager,
      user,
    );
    if (!impact.eligible) {
      throw new BadRequestException(
        `Cannot cancel RFQ: ${impact.blockingReasons.join(', ')}`,
      );
    }

    if (impact.approvalRequirement.required) {
      const idempotencyKey = dto.idempotencyKey
        ? `rfq-cancel:${eventId}:${dto.idempotencyKey}`
        : `rfq-cancel:${eventId}:${user.sub}:${Date.now()}`;
      const orgUnitId =
        impact.relatedPrs.find((pr) => pr.orgUnitId)?.orgUnitId ?? undefined;
      let instance;
      try {
        instance = await this.approvalInstances.create(
          {
            documentType: 'cancellation',
            documentId: eventId,
            amount: impact.quantityToRestoreAmount,
            idempotencyKey,
            ...(orgUnitId ? { orgUnitId } : {}),
          },
          user,
        );
      } catch (err) {
        if (err instanceof ConflictException) {
          const fresh = await this.events.findOne({
            where: { id: eventId, tenantId },
          });
          if (fresh?.cancellationApprovalStatus === 'pending') {
            return {
              sourcingEventId: eventId,
              status: fresh.status,
              cancellationStatus: 'pending_approval' as const,
              previousStatus: null,
              cancellationRequestId: fresh.cancellationRequestId,
              approvalInstanceId: fresh.cancellationApprovalInstanceId,
              cancelledAt: null,
              reasonCode: fresh.cancellationReasonCode,
              cancelledQuotations: 0,
              revokedInvitations: 0,
              cancelledAward: false,
              notifiedSuppliers: 0,
              notifiedInternalUsers: 0,
              alreadyCancelled: false,
              alreadyPending: true,
            };
          }
        }
        throw err;
      }
      const requestedAt = new Date();
      event.cancellationApprovalStatus = 'pending';
      event.cancellationApprovalInstanceId = instance.id;
      event.cancellationRequestId = instance.id;
      event.cancellationRequestedByUserId = user.sub;
      event.cancellationRequestedAt = requestedAt;
      event.cancellationReasonCode = reasonCode;
      event.cancellationInternalRemark = internalRemark;
      event.cancellationSupplierMessage = supplierMessage;
      await this.events.save(event);
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'sourcing_event.cancellation_requested',
        resourceType: 'sourcing_event',
        resourceId: eventId,
        metadata: {
          reasonCode,
          internalRemark,
          hasSupplierMessage: supplierMessage != null,
          approvalInstanceId: instance.id,
          workflowName: impact.approvalRequirement.workflowName,
          restoredAllocationAmount: impact.quantityToRestoreAmount,
          currency: impact.currency,
        },
      });
      return {
        sourcingEventId: eventId,
        status: event.status,
        cancellationStatus: 'pending_approval' as const,
        previousStatus: null,
        cancellationRequestId: instance.id,
        approvalInstanceId: instance.id,
        cancelledAt: null,
        reasonCode,
        cancelledQuotations: 0,
        revokedInvitations: 0,
        cancelledAward: false,
        notifiedSuppliers: 0,
        notifiedInternalUsers: 0,
        alreadyCancelled: false,
        alreadyPending: false,
      };
    }

    return this.executeCancellation(eventId, {
      tenantId,
      auditActorUserId: user.sub,
      cancelledByUserId: user.sub,
      reasonCode,
      internalRemark,
      supplierMessage,
      cancellationRequestId: randomUUID(),
      requestedByUserId: user.sub,
      requestedAt: new Date(),
    });
  }

  /**
   * Executes the cancellation inside one transaction: RFQ status,
   * quotation invalidation, invitation revocation, draft-award
   * reversal, supplier + internal notifications, one outbox event and
   * the audit trail commit or roll back together. PR allocations are
   * restored implicitly (eligible-line sums only count draft/sent
   * events); budget reservations stay at the PR untouched.
   */
  private async executeCancellation(
    eventId: string,
    opts: CancellationExecuteOptions,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const event = await manager.findOne(SourcingEvent, {
        where: { id: eventId, tenantId: opts.tenantId },
        ...(this.dataSource.options.type === 'postgres'
          ? { lock: { mode: 'pessimistic_write' as const } }
          : {}),
      });
      if (!event) throw new NotFoundException('Sourcing event not found');
      if (event.status === 'cancelled') {
        return {
          sourcingEventId: eventId,
          status: 'cancelled' as const,
          cancellationStatus: 'cancelled' as const,
          previousStatus: event.previousStatus,
          cancellationRequestId: event.cancellationRequestId,
          cancelledAt: event.cancelledAt,
          reasonCode: event.cancellationReasonCode,
          cancelledQuotations: 0,
          revokedInvitations: 0,
          cancelledAward: false,
          notifiedSuppliers: 0,
          notifiedInternalUsers: 0,
          alreadyCancelled: true,
          alreadyPending: false,
        };
      }

      const impact = await this.buildCancellationImpact(event, manager);
      if (!impact.eligible) {
        throw new BadRequestException(
          `Cannot cancel RFQ: ${impact.blockingReasons.join(', ')}`,
        );
      }

      const invitations = await manager.find(SourcingEventSupplierInvitation, {
        where: { sourcingEventId: eventId },
      });
      const quotations = await manager.find(SupplierQuotation, {
        where: { sourcingEventId: eventId },
      });

      const previousStatus = event.status;
      const cancelledAt = new Date();
      const supplierMessage = opts.supplierMessage?.trim() || null;
      event.status = 'cancelled';
      event.previousStatus = previousStatus;
      event.cancelledByUserId = opts.cancelledByUserId;
      event.cancelledAt = cancelledAt;
      event.cancellationReasonCode = opts.reasonCode;
      event.cancellationInternalRemark = opts.internalRemark?.trim() || null;
      event.cancellationSupplierMessage = supplierMessage;
      event.cancellationRequestId = opts.cancellationRequestId;
      if (opts.requestedByUserId) {
        event.cancellationRequestedByUserId = opts.requestedByUserId;
      }
      if (opts.requestedAt) {
        event.cancellationRequestedAt = opts.requestedAt;
      }
      if (opts.approvalInstanceId) {
        event.cancellationApprovalInstanceId = opts.approvalInstanceId;
        event.cancellationApprovalStatus = 'approved';
        event.cancellationApprovedByUserId = opts.approvedByUserId ?? null;
        event.cancellationApprovedAt = opts.approvedAt ?? cancelledAt;
      }
      await manager.save(event);

      const quoteResult = await manager
        .createQueryBuilder()
        .update(SupplierQuotation)
        .set({ status: 'cancelled' })
        .where('sourcing_event_id = :eventId', { eventId })
        .andWhere("status IN ('draft', 'submitted')")
        .execute();
      const cancelledQuotations = quoteResult.affected ?? 0;

      const invitationResult = await manager
        .createQueryBuilder()
        .update(SourcingEventSupplierInvitation)
        .set({ status: 'revoked' })
        .where('sourcing_event_id = :eventId', { eventId })
        .andWhere("status = 'pending'")
        .execute();
      const revokedInvitations = invitationResult.affected ?? 0;

      let cancelledAward = false;
      const draftAward = impact.relatedAwards.find((a) => a.status === 'draft');
      if (draftAward) {
        await manager.update(
          SourcingEventAward,
          { id: draftAward.id },
          { status: 'cancelled' },
        );
        cancelledAward = true;
      }

      // Supplier notifications: one inbox broadcast per affected
      // supplier tenant (invited and not previously revoked), plus a
      // single transactional outbox event for downstream consumers.
      const byTenant = new Map<string, { quotation?: SupplierQuotation }>();
      for (const inv of invitations) {
        if (inv.status === 'revoked') continue;
        if (!byTenant.has(inv.supplierTenantId)) {
          byTenant.set(inv.supplierTenantId, {});
        }
      }
      for (const quote of quotations) {
        if (quote.status !== 'draft' && quote.status !== 'submitted') continue;
        const entry = byTenant.get(quote.supplierTenantId) ?? {};
        entry.quotation = quote;
        byTenant.set(quote.supplierTenantId, entry);
      }
      const buyerTenantRow = await manager.findOne(Tenant, {
        where: { id: opts.tenantId },
      });
      const buyerName = buyerTenantRow?.name ?? 'The buyer';
      const supplierMessageForBody =
        supplierMessage ??
        'This RFQ has been cancelled by the buyer. No further action is required on your side.';
      const notificationRepo = manager.getRepository(InAppNotification);
      for (const [supplierTenantId, entry] of byTenant) {
        await notificationRepo.save(
          notificationRepo.create({
            tenantId: supplierTenantId,
            recipientUserId: null,
            eventType: 'sourcing_event.cancelled',
            title: `${event.documentNumber} cancelled`,
            body:
              `${event.documentNumber} (${event.title}) was cancelled by ${buyerName} on ${cancelledAt.toISOString().slice(0, 10)}. ` +
              (entry.quotation
                ? `Your quotation ${entry.quotation.documentNumber} has been cancelled. `
                : `The invitation is now closed. `) +
              supplierMessageForBody,
            payload: {
              sourcingEventId: eventId,
              documentNumber: event.documentNumber,
              title: event.title,
              buyerTenantId: opts.tenantId,
              supplierTenantId,
              ...(entry.quotation
                ? {
                    quotationId: entry.quotation.id,
                    quotationDocumentNumber: entry.quotation.documentNumber,
                  }
                : {}),
              cancelledAt: cancelledAt.toISOString(),
              supplierMessage,
              link: '/supplier/invitations',
            },
            sourceOutboxId: null,
            readAt: null,
          }),
        );
      }
      const outboxRepo = manager.getRepository(OutboxMessage);
      const outboxKey = `sourcing-event-cancelled:${eventId}`;
      const existingOutbox = await outboxRepo.findOne({
        where: { idempotencyKey: outboxKey },
      });
      if (!existingOutbox) {
        await outboxRepo.save(
          outboxRepo.create({
            idempotencyKey: outboxKey,
            eventType: 'sourcing_event.cancelled',
            payload: {
              sourcingEventId: eventId,
              documentNumber: event.documentNumber,
              title: event.title,
              tenantId: opts.tenantId,
              buyerTenantId: opts.tenantId,
              cancelledByUserId: opts.cancelledByUserId,
              cancelledAt: cancelledAt.toISOString(),
              reasonCode: opts.reasonCode,
              affectedSupplierTenantIds: [...byTenant.keys()],
            },
            status: 'pending',
            attempts: 0,
          }),
        );
      }

      // Internal notifications: RFQ creator, cancellation requester /
      // approver and the related PR requesters/creators.
      const internalRecipients = new Set<string>();
      const addRecipient = (id: string | null | undefined) => {
        if (id) internalRecipients.add(id);
      };
      addRecipient(event.createdByUserId);
      addRecipient(
        opts.requestedByUserId ?? event.cancellationRequestedByUserId,
      );
      addRecipient(opts.approvedByUserId);
      for (const pr of impact.relatedPrs) {
        addRecipient(pr.requestedByUserId);
        addRecipient(pr.createdByUserId);
      }
      const restoredSummary = impact.relatedPrItems
        .map(
          (row) =>
            `${row.purchaseRequisitionCode ?? '?'} line ${row.lineNumber ?? '?'}: ${row.restoredAmount} ${row.currency} restored (available after cancellation ${row.availableAmountAfter})`,
        )
        .join('; ');
      for (const uid of internalRecipients) {
        await notificationRepo.save(
          notificationRepo.create({
            tenantId: opts.tenantId,
            recipientUserId: uid,
            eventType: 'sourcing_event.cancelled',
            title: `${event.documentNumber} cancelled`,
            body:
              `${event.documentNumber} (${event.title}) was cancelled. Reason: ${opts.reasonCode}. ` +
              (restoredSummary
                ? `Restored PR allocations: ${restoredSummary}. `
                : '') +
              `Budget reservation remains at the PR — no budget reversal was posted.` +
              (opts.internalRemark?.trim()
                ? ` Internal remark: ${opts.internalRemark.trim()}`
                : ''),
            payload: {
              sourcingEventId: eventId,
              documentNumber: event.documentNumber,
              cancellationRequestId: opts.cancellationRequestId,
              restoredLines: impact.relatedPrItems.map((row) => ({
                purchaseRequisitionId: row.purchaseRequisitionId,
                purchaseRequisitionLineId: row.purchaseRequisitionLineId,
                restoredAmount: row.restoredAmount,
                currency: row.currency,
              })),
            },
            sourceOutboxId: null,
            readAt: null,
          }),
        );
      }

      const auditRepo = manager.getRepository(AuditEvent);
      await auditRepo.save(
        auditRepo.create({
          tenantId: opts.tenantId,
          actorUserId: opts.auditActorUserId,
          action: 'sourcing_event.cancelled',
          resourceType: 'sourcing_event',
          resourceId: eventId,
          metadata: {
            previousStatus,
            reasonCode: opts.reasonCode,
            internalRemark: opts.internalRemark?.trim() || null,
            supplierMessage,
            cancelledByUserId: opts.cancelledByUserId,
            approvedByUserId: opts.approvedByUserId ?? null,
            cancellationRequestId: opts.cancellationRequestId,
            cancelledQuotations,
            invalidatedAcceptedQuotations: impact.affectedQuotations.filter(
              (q) =>
                q.buyerDecision === 'accepted' &&
                (q.status === 'draft' || q.status === 'submitted'),
            ).length,
            revokedInvitations,
            cancelledAward,
            notifiedSupplierTenantIds: [...byTenant.keys()],
            notifiedInternalUserIds: [...internalRecipients],
            restoredAllocations: impact.relatedPrItems.map((row) => ({
              purchaseRequisitionId: row.purchaseRequisitionId,
              purchaseRequisitionLineId: row.purchaseRequisitionLineId,
              restoredAmount: row.restoredAmount,
              availableAmountAfter: row.availableAmountAfter,
              currency: row.currency,
            })),
            budget: {
              heldAt: 'purchase_requisition',
              currentReservedAmount: impact.budget.currentReservedAmount,
              reversalAmount: '0.00',
              restorationAmount: '0.00',
              releaseAmount: '0.00',
              remainingReservationAmount:
                impact.budget.remainingReservationAmount,
            },
          },
        }),
      );

      return {
        sourcingEventId: eventId,
        status: 'cancelled' as const,
        cancellationStatus: 'cancelled' as const,
        previousStatus,
        cancellationRequestId: opts.cancellationRequestId,
        cancelledAt,
        reasonCode: opts.reasonCode,
        cancelledQuotations,
        revokedInvitations,
        cancelledAward,
        notifiedSuppliers: byTenant.size,
        notifiedInternalUsers: internalRecipients.size,
        alreadyCancelled: false,
        alreadyPending: false,
      };
    });
  }

  /**
   * Lazy approval sync (same pattern as PR approval): once the
   * cancellation instance leaves `in_progress`, apply its outcome on
   * the next read/mutation — execute on approval, release the lock on
   * reject/recall. Called from get/list/preview/cancel paths.
   */
  private async syncCancellationIfNeeded(
    event: SourcingEvent,
    user: RequestUser,
  ): Promise<SourcingEvent> {
    if (
      event.cancellationApprovalStatus !== 'pending' ||
      !event.cancellationApprovalInstanceId
    ) {
      return event;
    }
    const instance = await this.approvalInstancesRows.findOne({
      where: {
        id: event.cancellationApprovalInstanceId,
        tenantId: event.tenantId,
      },
    });
    if (!instance || instance.status === 'in_progress') return event;

    if (instance.status === 'approved') {
      const lastApprove = await this.approvalInstanceEvents.findOne({
        where: {
          tenantId: event.tenantId,
          instanceId: instance.id,
          actionType: 'approve',
        },
        order: { createdAt: 'DESC' },
      });
      try {
        await this.executeCancellation(event.id, {
          tenantId: event.tenantId,
          auditActorUserId: user.sub,
          cancelledByUserId:
            lastApprove?.actorUserId ??
            event.cancellationRequestedByUserId ??
            user.sub,
          approvedByUserId: lastApprove?.actorUserId ?? null,
          approvedAt: instance.completedAt ?? new Date(),
          approvalInstanceId: instance.id,
          reasonCode: event.cancellationReasonCode ?? 'other',
          internalRemark: event.cancellationInternalRemark,
          supplierMessage: event.cancellationSupplierMessage,
          cancellationRequestId: event.cancellationRequestId ?? instance.id,
        });
      } catch (err) {
        await this.audit.log({
          tenantId: event.tenantId,
          actorUserId: user.sub,
          action: 'sourcing_event.cancellation_execution_failed',
          resourceType: 'sourcing_event',
          resourceId: event.id,
          metadata: {
            approvalInstanceId: instance.id,
            error: err instanceof Error ? err.message : 'Execution failed',
          },
        });
        return event;
      }
      const fresh = await this.events.findOne({
        where: { id: event.id, tenantId: event.tenantId },
      });
      return fresh ?? event;
    }

    const terminalStatus =
      instance.status === 'rejected' ? 'rejected' : 'withdrawn';
    await this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOne(SourcingEvent, {
        where: { id: event.id, tenantId: event.tenantId },
        ...(this.dataSource.options.type === 'postgres'
          ? { lock: { mode: 'pessimistic_write' as const } }
          : {}),
      });
      if (!locked || locked.cancellationApprovalStatus !== 'pending') {
        return;
      }
      locked.cancellationApprovalStatus = terminalStatus;
      await manager.save(locked);
      const auditRepo = manager.getRepository(AuditEvent);
      await auditRepo.save(
        auditRepo.create({
          tenantId: event.tenantId,
          actorUserId: user.sub,
          action:
            terminalStatus === 'rejected'
              ? 'sourcing_event.cancellation_rejected'
              : 'sourcing_event.cancellation_withdrawn',
          resourceType: 'sourcing_event',
          resourceId: event.id,
          metadata: {
            approvalInstanceId: instance.id,
            instanceStatus: instance.status,
            requestedByUserId: event.cancellationRequestedByUserId,
          },
        }),
      );
      if (
        terminalStatus === 'rejected' &&
        event.cancellationRequestedByUserId
      ) {
        const notificationRepo = manager.getRepository(InAppNotification);
        await notificationRepo.save(
          notificationRepo.create({
            tenantId: event.tenantId,
            recipientUserId: event.cancellationRequestedByUserId,
            eventType: 'sourcing_event.cancellation_rejected',
            title: `${event.documentNumber} cancellation rejected`,
            body: `The cancellation request for ${event.documentNumber} (${event.title}) was rejected. The RFQ remains active and fully operable.`,
            payload: {
              sourcingEventId: event.id,
              documentNumber: event.documentNumber,
              approvalInstanceId: instance.id,
            },
            sourceOutboxId: null,
            readAt: null,
          }),
        );
      }
    });
    const fresh = await this.events.findOne({
      where: { id: event.id, tenantId: event.tenantId },
    });
    return fresh ?? event;
  }

  /** GET /sourcing-events/:id/cancellation-history — stored cancellation trail. */
  async getCancellationHistory(eventId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const loaded = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!loaded) throw new NotFoundException('Sourcing event not found');
    const event = await this.syncCancellationIfNeeded(loaded, user);
    const actions = [
      'sourcing_event.cancelled',
      'sourcing_event.cancellation_requested',
      'sourcing_event.cancellation_rejected',
      'sourcing_event.cancellation_withdrawn',
      'sourcing_event.cancellation_execution_failed',
    ];
    const history = await this.audit.documentHistory(
      user,
      'sourcing_event',
      eventId,
    );
    return {
      sourcingEventId: eventId,
      cancellation: {
        status: event.status,
        previousStatus: event.previousStatus,
        reasonCode: event.cancellationReasonCode,
        internalRemark: event.cancellationInternalRemark,
        supplierMessage: event.cancellationSupplierMessage,
        requestedByUserId: event.cancellationRequestedByUserId,
        requestedAt: event.cancellationRequestedAt,
        approvedByUserId: event.cancellationApprovedByUserId,
        approvedAt: event.cancellationApprovedAt,
        cancelledByUserId: event.cancelledByUserId,
        cancelledAt: event.cancelledAt,
        approvalStatus: event.cancellationApprovalStatus,
        approvalInstanceId: event.cancellationApprovalInstanceId,
        requestId: event.cancellationRequestId,
      },
      history: history
        .filter((row) => actions.includes(row.action))
        .map((row) => ({
          id: row.id,
          action: row.action,
          actorUserId: row.actorUserId,
          metadata: row.metadata,
          createdAt: row.createdAt,
        })),
    };
  }

  async get(id: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const loaded = await this.events.findOne({ where: { id, tenantId } });
    if (!loaded) throw new NotFoundException('Sourcing event not found');
    const event = await this.syncCancellationIfNeeded(loaded, user);

    const lines = await this.eventLines.find({
      where: { sourcingEventId: event.id },
      order: { createdAt: 'ASC' },
    });
    const attachments = await this.eventAttachments.find({
      where: { sourcingEventId: event.id },
      order: { createdAt: 'ASC' },
    });

    const totalAmount = lines.reduce(
      (acc, row) => addMoney(acc, asMoney(row.amount)),
      '0.00',
    );

    // Enrich lines with the PR delivery points (allocations, plus the
    // single-location snapshot on the PR line) so detail screens can show
    // where each line must be delivered — same shape as listEligibleLines.
    const prLineIds = [
      ...new Set(lines.map((l) => l.purchaseRequisitionLineId)),
    ];
    const prLines = prLineIds.length
      ? await this.prLines.find({ where: { tenantId, id: In(prLineIds) } })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const allocRows = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLineDeliveryAllocation)
          .find({
            where: { tenantId, purchaseRequisitionLineId: In(prLineIds) },
            order: { createdAt: 'ASC' },
          })
      : [];
    const allocsByPrLine = new Map<
      string,
      PurchaseRequisitionLineDeliveryAllocation[]
    >();
    for (const a of allocRows) {
      const group = allocsByPrLine.get(a.purchaseRequisitionLineId) ?? [];
      group.push(a);
      allocsByPrLine.set(a.purchaseRequisitionLineId, group);
    }
    const locIds = [
      ...new Set([
        ...allocRows.map((a) => a.deliveryLocationId),
        ...prLines
          .map((l) => l.deliveryLocationId)
          .filter((id): id is string => Boolean(id)),
      ]),
    ];
    const locs = locIds.length
      ? await this.dataSource.getRepository(DeliveryLocation).find({
          where: { id: In(locIds), tenantId },
        })
      : [];
    const locById = new Map(locs.map((l) => [l.id, l]));
    const liveAddress = (locId: string) => {
      const loc = locById.get(locId);
      return loc
        ? [
            loc.addressLine1,
            loc.addressLine2,
            loc.city,
            loc.postalCode,
            loc.country,
          ]
            .filter(Boolean)
            .join(', ')
        : '';
    };
    const enrichedLines = lines.map((line) => {
      const prLine = prLineById.get(line.purchaseRequisitionLineId);
      const deliveryLocations = (
        allocsByPrLine.get(line.purchaseRequisitionLineId) ?? []
      ).map((a) => {
        const hasSnapshot =
          a.deliveryLocationCode || a.deliveryLocationName || a.deliveryAddress;
        const loc = locById.get(a.deliveryLocationId);
        return {
          id: a.deliveryLocationId,
          code: hasSnapshot ? a.deliveryLocationCode : (loc?.code ?? null),
          name: hasSnapshot ? a.deliveryLocationName : (loc?.name ?? null),
          address: hasSnapshot
            ? (a.deliveryAddress ?? '')
            : liveAddress(a.deliveryLocationId),
          quantity: String(a.quantity),
          deliveryFeeAmount: String(a.deliveryFeeAmount ?? '0.00'),
        };
      });
      const deliveryLocation = prLine?.deliveryLocationId
        ? {
            id: prLine.deliveryLocationId,
            // Snapshot at PR creation wins over live master data.
            code:
              prLine.deliveryLocationCode ??
              locById.get(prLine.deliveryLocationId)?.code ??
              null,
            name:
              prLine.deliveryLocationName ??
              locById.get(prLine.deliveryLocationId)?.name ??
              null,
            address:
              prLine.deliveryAddress ?? liveAddress(prLine.deliveryLocationId),
          }
        : null;
      return { ...line, deliveryLocations, deliveryLocation };
    });

    const createdBy = await this.resolveUserSummary(event.createdByUserId);
    const cancelledBy = event.cancelledByUserId
      ? await this.resolveUserSummary(event.cancelledByUserId)
      : null;
    const cancellationRequestedBy = event.cancellationRequestedByUserId
      ? await this.resolveUserSummary(event.cancellationRequestedByUserId)
      : null;
    const cancellationApprovedBy = event.cancellationApprovedByUserId
      ? await this.resolveUserSummary(event.cancellationApprovedByUserId)
      : null;

    return {
      ...event,
      lines: enrichedLines,
      attachments,
      totalAmount,
      createdBy,
      cancelledBy,
      cancellationRequestedBy,
      cancellationApprovedBy,
    };
  }

  async listEligibleLines(user: RequestUser, purchaseRequisitionId?: string) {
    const tenantId = this.requireTenant(user);
    const today = new Date().toISOString().slice(0, 10);
    // A specific PR must be validated explicitly so the caller can tell
    // "expired / not approved" apart from "fully sourced" (empty lines).
    if (purchaseRequisitionId) {
      const pr = await this.prs.findOne({
        where: { id: purchaseRequisitionId, tenantId },
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (pr.status !== 'approved') {
        throw new BadRequestException(
          'Only approved purchase requisitions can be sourced',
        );
      }
      if (pr.expiresAt && pr.expiresAt < today) {
        throw new BadRequestException('Purchase requisition has expired');
      }
    }
    const qb = this.prLines
      .createQueryBuilder('line')
      .innerJoin(
        PurchaseRequisition,
        'pr',
        'pr.id = line.purchase_requisition_id',
      )
      .leftJoin(
        ItemMaster,
        'item',
        'item.id = line.item_master_id AND item.tenant_id = :itemTenantId',
        { itemTenantId: tenantId },
      )
      .leftJoin(
        DeliveryLocation,
        'loc',
        'loc.id = line.delivery_location_id AND loc.tenant_id = :locTenantId',
        { locTenantId: tenantId },
      )
      .select('line.purchase_requisition_id', 'purchaseRequisitionId')
      .addSelect('line.id', 'purchaseRequisitionLineId')
      .addSelect('line.line_number', 'lineNumber')
      .addSelect('line.amount', 'amount')
      .addSelect('line.cancelled_amount', 'cancelledAmount')
      .addSelect('line.quantity', 'quantity')
      .addSelect('line.unit_price', 'unitPrice')
      .addSelect('line.description', 'description')
      // Raw date column (driver-agnostic): formatted to YYYY-MM-DD
      // in JS below instead of Postgres-only TO_CHAR.
      .addSelect('line.needed_by_date', 'neededByDate')
      .addSelect('line.line_type', 'lineType')
      .addSelect('line.delivery_location_id', 'deliveryLocationId')
      .addSelect('loc.code', 'deliveryLocationCode')
      .addSelect('loc.name', 'deliveryLocationName')
      .addSelect('loc.address_line1', 'deliveryAddressLine1')
      .addSelect('loc.address_line2', 'deliveryAddressLine2')
      .addSelect('loc.city', 'deliveryCity')
      .addSelect('loc.postal_code', 'deliveryPostalCode')
      .addSelect('loc.country', 'deliveryCountry')
      .addSelect('line.delivery_location_code', 'snapCode')
      .addSelect('line.delivery_location_name', 'snapName')
      .addSelect('line.delivery_address', 'snapAddress')
      .addSelect('item.item_code', 'itemCode')
      .addSelect('item.name', 'itemName')
      .where('line.tenant_id = :tenantId', { tenantId })
      .andWhere('pr.status = :status', { status: 'approved' })
      .andWhere("pr.cancellationApprovalStatus != 'pending'")
      // Expired PRs are no longer purchasable, even if still approved.
      .andWhere('(pr.expires_at IS NULL OR pr.expires_at >= :today)', { today })
      // Delivery-charge lines are not separate sourcing lines: delivery
      // is flagged on the PR and split per point on the goods lines'
      // allocations; fees are recorded on those allocations when the
      // quotation is captured.
      .andWhere("line.line_type != 'delivery'");

    if (purchaseRequisitionId) {
      qb.andWhere('pr.id = :purchaseRequisitionId', { purchaseRequisitionId });
    }

    const lines = await qb
      .orderBy('pr.document_number', 'ASC')
      .addOrderBy('line.line_number', 'ASC')
      .getRawMany<{
        purchaseRequisitionId: string;
        purchaseRequisitionLineId: string;
        lineNumber: number;
        amount: string;
        cancelledAmount: string;
        quantity: string | null;
        unitPrice: string | null;
        description: string | null;
        neededByDate: string | null;
        lineType: string | null;
        deliveryLocationId: string | null;
        deliveryLocationCode: string | null;
        deliveryLocationName: string | null;
        deliveryAddressLine1: string | null;
        deliveryAddressLine2: string | null;
        deliveryCity: string | null;
        deliveryPostalCode: string | null;
        deliveryCountry: string | null;
        snapCode: string | null;
        snapName: string | null;
        snapAddress: string | null;
        itemCode: string | null;
        itemName: string | null;
      }>();

    if (lines.length === 0) return [];

    const lineIds = lines.map((l) => l.purchaseRequisitionLineId);
    const sourcedRows: SourcedTotalRow[] = await this.eventLines
      .createQueryBuilder('sel')
      .innerJoin(SourcingEvent, 'se', 'se.id = sel.sourcing_event_id')
      .select('sel.purchase_requisition_line_id', 'purchaseRequisitionLineId')
      .addSelect('SUM(sel.amount)', 'total')
      .where('sel.tenant_id = :tenantId', { tenantId })
      .andWhere('se.status IN (:...statuses)', { statuses: ['draft', 'sent'] })
      .andWhere('sel.purchase_requisition_line_id IN (:...lineIds)', {
        lineIds,
      })
      .groupBy('sel.purchase_requisition_line_id')
      .getRawMany();

    const sourcedByLine = new Map(
      sourcedRows.map((r) => [
        r.purchaseRequisitionLineId,
        asMoney(parseMoney(r.total ?? '0')),
      ]),
    );

    // Per-point delivery splits (PRs requiring delivery at specified
    // points carry no single line delivery location).
    const allocRows = lineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLineDeliveryAllocation)
          .find({
            where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
            order: { createdAt: 'ASC' },
          })
      : [];
    const allocLocIds = [
      ...new Set(allocRows.map((a) => a.deliveryLocationId)),
    ];
    const allocLocs = allocLocIds.length
      ? await this.dataSource.getRepository(DeliveryLocation).find({
          where: { id: In(allocLocIds), tenantId },
        })
      : [];
    const allocLocById = new Map(allocLocs.map((l) => [l.id, l]));
    const allocsByLine = new Map<
      string,
      PurchaseRequisitionLineDeliveryAllocation[]
    >();
    for (const a of allocRows) {
      const group = allocsByLine.get(a.purchaseRequisitionLineId) ?? [];
      group.push(a);
      allocsByLine.set(a.purchaseRequisitionLineId, group);
    }

    return lines
      .map((line) => {
        const already =
          sourcedByLine.get(line.purchaseRequisitionLineId) ?? '0.00';
        const remaining = remainingLineAmount(
          subMoney(asMoney(line.amount), asMoney(line.cancelledAmount ?? '0')),
          already,
        );
        return {
          purchaseRequisitionId: line.purchaseRequisitionId,
          purchaseRequisitionLineId: line.purchaseRequisitionLineId,
          lineNumber: line.lineNumber,
          itemCode: line.itemCode,
          itemName: line.itemName,
          description: line.description,
          neededByDate: (() => {
            if (!line.neededByDate) return null;
            const d = new Date(line.neededByDate);
            return Number.isNaN(d.getTime())
              ? null
              : d.toISOString().slice(0, 10);
          })(),
          lineType: line.lineType,
          deliveryLocations: (
            allocsByLine.get(line.purchaseRequisitionLineId) ?? []
          ).map((a) => {
            const loc = allocLocById.get(a.deliveryLocationId);
            const hasSnapshot =
              a.deliveryLocationCode ||
              a.deliveryLocationName ||
              a.deliveryAddress;
            return {
              id: a.deliveryLocationId,
              code: hasSnapshot
                ? (a.deliveryLocationCode ?? null)
                : (loc?.code ?? null),
              name: hasSnapshot
                ? (a.deliveryLocationName ?? null)
                : (loc?.name ?? null),
              address: hasSnapshot
                ? (a.deliveryAddress ?? '')
                : [
                    loc?.addressLine1,
                    loc?.addressLine2,
                    loc?.city,
                    loc?.postalCode,
                    loc?.country,
                  ]
                    .filter(Boolean)
                    .join(', '),
              quantity: String(a.quantity),
              deliveryFeeAmount: String(a.deliveryFeeAmount ?? '0.00'),
            };
          }),
          deliveryLocation: line.deliveryLocationId
            ? {
                id: line.deliveryLocationId,
                // Snapshot at PR creation wins over live master data.
                code: line.snapCode ?? line.deliveryLocationCode,
                name: line.snapName ?? line.deliveryLocationName,
                address:
                  line.snapAddress ??
                  [
                    line.deliveryAddressLine1,
                    line.deliveryAddressLine2,
                    line.deliveryCity,
                    line.deliveryPostalCode,
                    line.deliveryCountry,
                  ]
                    .filter(Boolean)
                    .join(', '),
              }
            : null,
          quantity: line.quantity,
          unitPrice: line.unitPrice ? asMoney(line.unitPrice) : null,
          lineAmount: asMoney(line.amount),
          sourcedAmount: already,
          remainingAmount: remaining,
        };
      })
      .filter(
        (row) => compareMoney(parseMoney(row.remainingAmount), '0.00') > 0,
      );
  }
}
