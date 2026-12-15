import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  isPositiveMoney,
  parseMoney,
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
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { SequencesService } from '../common-services/sequences.service';
import { RfqRequirementsService } from '../information-survey/services/rfq-requirements.service';
import { ProcurementTermsService } from '../procurement-terms/procurement-terms.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateSourcingEventDto } from './dto/create-sourcing-event.dto';
import {
  assertAllocationWithinRemaining,
  remainingLineAmount,
} from './line-allocation';

type SourcedTotalRow = {
  purchaseRequisitionLineId: string;
  total: string | null;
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
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly rfqRequirements: RfqRequirementsService,
    private readonly procurementTerms: ProcurementTermsService,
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
          assertAllocationWithinRemaining(line.amount, already, requested);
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
    const data = [...pagePinned, ...pageRest].map((event) => ({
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

    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');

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

  async get(id: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const event = await this.events.findOne({ where: { id, tenantId } });
    if (!event) throw new NotFoundException('Sourcing event not found');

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

    const createdBy = await this.resolveUserSummary(event.createdByUserId);

    return {
      ...event,
      lines,
      attachments,
      totalAmount,
      createdBy,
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
      .addSelect('line.quantity', 'quantity')
      .addSelect('line.unit_price', 'unitPrice')
      .addSelect('line.description', 'description')
      .addSelect("TO_CHAR(line.needed_by_date, 'YYYY-MM-DD')", 'neededByDate')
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
        const remaining = remainingLineAmount(line.amount, already);
        return {
          purchaseRequisitionId: line.purchaseRequisitionId,
          purchaseRequisitionLineId: line.purchaseRequisitionLineId,
          lineNumber: line.lineNumber,
          itemCode: line.itemCode,
          itemName: line.itemName,
          description: line.description,
          neededByDate: line.neededByDate ?? null,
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
