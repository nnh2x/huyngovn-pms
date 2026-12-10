import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { addMoney, asMoney, parseMoney } from '../../common/money';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationClarification } from '../../database/entities/supplier-quotation-clarification.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotationVersionLine } from '../../database/entities/supplier-quotation-version-line.entity';
import { SupplierQuotationVersion } from '../../database/entities/supplier-quotation-version.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateSupplierQuotationDto } from './dto/create-supplier-quotation.dto';
import type { CreateQuotationClarificationDto } from './dto/create-quotation-clarification.dto';
import type { SubmitSupplierQuotationDto } from './dto/submit-supplier-quotation.dto';
import type { UpdateSupplierQuotationDto } from './dto/update-supplier-quotation.dto';
import { computeQuoteLineTotal } from './quote-line-total';

@Injectable()
export class SupplierQuotationsService {
  constructor(
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
    @InjectRepository(SupplierQuotationVersion)
    private readonly versions: Repository<SupplierQuotationVersion>,
    @InjectRepository(SupplierQuotationVersionLine)
    private readonly versionLines: Repository<SupplierQuotationVersionLine>,
    @InjectRepository(SupplierQuotationClarification)
    private readonly clarifications: Repository<SupplierQuotationClarification>,
    @InjectRepository(SourcingEventSupplierInvitation)
    private readonly invitations: Repository<SourcingEventSupplierInvitation>,
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  private requireSupplier(user: RequestUser): string {
    if (user.role !== 'supplier') throw new ForbiddenException();
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    return user.tenantId;
  }

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private async loadQuoteForUser(
    id: string,
    user: RequestUser,
  ): Promise<SupplierQuotation> {
    const quote = await this.quotations.findOne({ where: { id } });
    if (!quote) throw new NotFoundException('Quotation not found');

    if (user.role === 'supplier') {
      if (!user.tenantId || quote.supplierTenantId !== user.tenantId) {
        throw new ForbiddenException();
      }
      return quote;
    }
    if (user.role === 'buyer' || user.role === 'platform_admin') {
      const buyerTenantId = this.requireBuyer(user);
      if (quote.buyerTenantId !== buyerTenantId) throw new ForbiddenException();
      return quote;
    }
    throw new ForbiddenException();
  }

  private mapLines(lines: SupplierQuotationLine[]) {
    return lines.map((row) => ({
      ...row,
      unitPrice: asMoney(row.unitPrice),
      taxAmount: asMoney(row.taxAmount),
      lineTotal: asMoney(row.lineTotal),
    }));
  }

  private async mapQuoteResponse(quote: SupplierQuotation) {
    const lines = await this.quoteLines.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });
    // Attach source-line delivery context (point + address) so both
    // supplier and buyer see where each quoted line delivers to.
    const eventLineIds = lines.map((l) => l.sourcingEventLineId);
    const eventLines = eventLineIds.length
      ? await this.eventLines.find({
          where: { id: In(eventLineIds), tenantId: quote.buyerTenantId },
        })
      : [];
    const eventLineById = new Map(eventLines.map((l) => [l.id, l]));
    const prLineIds = eventLines
      .map((l) => l.purchaseRequisitionLineId)
      .filter((v): v is string => Boolean(v));
    const prLines = prLineIds.length
      ? await this.dataSource.getRepository(PurchaseRequisitionLine).find({
          where: { id: In(prLineIds), tenantId: quote.buyerTenantId },
        })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const allocations = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLineDeliveryAllocation)
          .find({ where: { purchaseRequisitionLineId: In(prLineIds) } })
      : [];
    const locationIds = [
      ...new Set([
        ...(prLines
          .map((l) => l.deliveryLocationId)
          .filter(Boolean) as string[]),
        ...allocations.map((a) => a.deliveryLocationId),
      ]),
    ];
    const locations = locationIds.length
      ? await this.dataSource.getRepository(DeliveryLocation).find({
          where: { id: In(locationIds), tenantId: quote.buyerTenantId },
        })
      : [];
    const locationById = new Map(
      locations.map((loc) => [
        loc.id,
        {
          id: loc.id,
          code: loc.code,
          name: loc.name,
          address: [
            loc.addressLine1,
            loc.addressLine2,
            loc.city,
            loc.postalCode,
            loc.country,
          ]
            .filter(Boolean)
            .join(', '),
        },
      ]),
    );

    const snapshotLocation = (
      id: string,
      code: string | null | undefined,
      name: string | null | undefined,
      address: string | null | undefined,
    ) =>
      code || name || address
        ? { id, code: code ?? null, name: name ?? null, address: address ?? '' }
        : (locationById.get(id) ?? null);
    const enriched = lines.map((row) => {
      const eventLine = eventLineById.get(row.sourcingEventLineId);
      const prLine = eventLine?.purchaseRequisitionLineId
        ? prLineById.get(eventLine.purchaseRequisitionLineId)
        : undefined;
      const lineAllocations = allocations.filter(
        (a) => a.purchaseRequisitionLineId === prLine?.id,
      );
      return {
        description: prLine?.description ?? null,
        lineType: prLine?.lineType ?? null,
        deliveryLocation: prLine?.deliveryLocationId
          ? snapshotLocation(
              prLine.deliveryLocationId,
              prLine.deliveryLocationCode,
              prLine.deliveryLocationName,
              prLine.deliveryAddress,
            )
          : null,
        deliveryLocations: lineAllocations.map((a) => ({
          ...(snapshotLocation(
            a.deliveryLocationId,
            a.deliveryLocationCode,
            a.deliveryLocationName,
            a.deliveryAddress,
          ) ?? {
            id: a.deliveryLocationId,
            code: null,
            name: null,
            address: '',
          }),
          quantity: String(a.quantity),
          deliveryFeeAmount: String(a.deliveryFeeAmount ?? '0.00'),
        })),
      };
    });
    return {
      ...quote,
      totalAmount: asMoney(quote.totalAmount),
      lines: this.mapLines(lines).map((row, i) => ({ ...row, ...enriched[i] })),
    };
  }

  private async resolveEventLines(
    quote: SupplierQuotation,
    lineIds: string[],
  ): Promise<SourcingEventLine[]> {
    if (new Set(lineIds).size !== lineIds.length) {
      throw new BadRequestException('Duplicate sourcing event line');
    }
    const eventLines = await this.eventLines.find({
      where: {
        tenantId: quote.buyerTenantId,
        sourcingEventId: quote.sourcingEventId,
        id: In(lineIds),
      },
    });
    if (eventLines.length !== lineIds.length) {
      throw new BadRequestException('Sourcing event line not found');
    }
    return eventLines;
  }

  private computeTotals(
    lines: {
      unitPrice: string;
      quantity?: string;
      taxAmount?: string;
      lineTotal?: string;
    }[],
  ) {
    const lineTotals = lines.map((line) =>
      computeQuoteLineTotal({
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        taxAmount: line.taxAmount,
        lineTotal: line.lineTotal,
      }),
    );
    const totalAmount = lineTotals.reduce(
      (acc, value) => addMoney(acc, value),
      '0.00',
    );
    return { lineTotals, totalAmount };
  }

  async listMine(user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);
    const rows = await this.quotations.find({
      where: { supplierTenantId },
      order: { updatedAt: 'DESC' },
      take: 100,
    });
    return rows.map((row) => ({
      id: row.id,
      documentNumber: row.documentNumber,
      sourcingEventId: row.sourcingEventId,
      status: row.status,
      totalAmount: asMoney(row.totalAmount),
      revisionNumber: row.revisionNumber,
      updatedAt: row.updatedAt,
    }));
  }

  async create(dto: CreateSupplierQuotationDto, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);

    const invitation = await this.invitations.findOne({
      where: {
        id: dto.sourcingEventSupplierInvitationId,
        supplierTenantId,
      },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== 'accepted') {
      throw new BadRequestException(
        'Invitation must be accepted before quoting',
      );
    }

    const existing = await this.quotations.findOne({
      where: { sourcingEventSupplierInvitationId: invitation.id },
    });
    if (existing && existing.status !== 'withdrawn') {
      throw new BadRequestException(
        'Quotation already exists for this invitation',
      );
    }

    const event = await this.events.findOne({
      where: { id: invitation.sourcingEventId, tenantId: invitation.tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (event.status !== 'draft') {
      throw new BadRequestException(
        'Sourcing event is not open for quotations',
      );
    }

    await this.resolveEventLines(
      {
        buyerTenantId: invitation.tenantId,
        sourcingEventId: event.id,
      } as SupplierQuotation,
      dto.lines.map((l) => l.sourcingEventLineId),
    );

    const seq = await this.sequences.next(user, 'supplier_quotation');
    const documentNumber = `QT-${String(seq.value).padStart(6, '0')}`;
    const { lineTotals, totalAmount } = this.computeTotals(dto.lines);

    const createdId = await this.dataSource.transaction(async (manager) => {
      const quoteRepo = manager.getRepository(SupplierQuotation);
      const quote = await quoteRepo.save(
        quoteRepo.create({
          buyerTenantId: invitation.tenantId,
          supplierTenantId,
          sourcingEventId: event.id,
          sourcingEventSupplierInvitationId: invitation.id,
          documentNumber,
          status: 'draft',
          currency: (dto.currency ?? 'VND').toUpperCase(),
          validityDate: dto.validityDate,
          leadTimeDays: dto.leadTimeDays ?? null,
          totalAmount: asMoney(totalAmount),
          submitIdempotencyKey: null,
          submittedAt: null,
          revisionNumber: 0,
          createdByUserId: user.sub,
        }),
      );

      const lineRepo = manager.getRepository(SupplierQuotationLine);
      for (let i = 0; i < dto.lines.length; i += 1) {
        const input = dto.lines[i];
        await lineRepo.save(
          lineRepo.create({
            tenantId: supplierTenantId,
            supplierQuotationId: quote.id,
            sourcingEventLineId: input.sourcingEventLineId,
            quantity: input.quantity ?? '1.0000',
            unitPrice: parseMoney(input.unitPrice, 'unitPrice'),
            taxAmount: parseMoney(input.taxAmount ?? '0.00', 'taxAmount'),
            lineTotal: lineTotals[i],
          }),
        );
      }

      await this.audit.log({
        tenantId: supplierTenantId,
        actorUserId: user.sub,
        action: 'supplier_quotation.created',
        resourceType: 'supplier_quotation',
        resourceId: quote.id,
      });

      return quote.id;
    });

    return this.get(createdId, user);
  }

  async get(id: string, user: RequestUser) {
    const quote = await this.loadQuoteForUser(id, user);
    return this.mapQuoteResponse(quote);
  }

  async updateDraft(
    id: string,
    dto: UpdateSupplierQuotationDto,
    user: RequestUser,
  ) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status !== 'draft') {
      throw new BadRequestException('Only draft quotations can be updated');
    }

    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId, tenantId: quote.buyerTenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertBeforeDeadline(event);

    if (dto.currency != null) quote.currency = dto.currency.toUpperCase();
    if (dto.validityDate != null) quote.validityDate = dto.validityDate;
    if (dto.leadTimeDays !== undefined) quote.leadTimeDays = dto.leadTimeDays;

    let lineTotals: string[] | null = null;
    if (dto.lines != null) {
      await this.resolveEventLines(
        quote,
        dto.lines.map((l) => l.sourcingEventLineId),
      );
      const computed = this.computeTotals(dto.lines);
      lineTotals = computed.lineTotals;
      quote.totalAmount = asMoney(computed.totalAmount);
    }

    await this.dataSource.transaction(async (manager) => {
      const quoteRepo = manager.getRepository(SupplierQuotation);
      await quoteRepo.save(quote);

      if (dto.lines != null && lineTotals) {
        const lineRepo = manager.getRepository(SupplierQuotationLine);
        const awardLineRepo = manager.getRepository(SourcingEventAwardLine);
        const existing = await lineRepo.find({
          where: { supplierQuotationId: quote.id },
        });
        const byEventLine = new Map(
          existing.map((line) => [line.sourcingEventLineId, line]),
        );

        for (let i = 0; i < dto.lines.length; i += 1) {
          const input = dto.lines[i];
          const prior = byEventLine.get(input.sourcingEventLineId);
          const payload = {
            quantity: input.quantity ?? '1.0000',
            unitPrice: parseMoney(input.unitPrice, 'unitPrice'),
            taxAmount: parseMoney(input.taxAmount ?? '0.00', 'taxAmount'),
            lineTotal: lineTotals[i],
          };
          if (prior) {
            Object.assign(prior, payload);
            await lineRepo.save(prior);
            byEventLine.delete(input.sourcingEventLineId);
          } else {
            await lineRepo.save(
              lineRepo.create({
                tenantId: supplierTenantId,
                supplierQuotationId: quote.id,
                sourcingEventLineId: input.sourcingEventLineId,
                ...payload,
              }),
            );
          }
        }

        for (const orphan of byEventLine.values()) {
          const awardRefs = await awardLineRepo.count({
            where: { supplierQuotationLineId: orphan.id },
          });
          if (awardRefs > 0) continue;
          await lineRepo.delete({ id: orphan.id });
        }
      }

      await this.audit.log({
        tenantId: supplierTenantId,
        actorUserId: user.sub,
        action: 'supplier_quotation.updated',
        resourceType: 'supplier_quotation',
        resourceId: quote.id,
      });
    });

    return this.get(id, user);
  }

  async revise(id: string, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status !== 'submitted') {
      throw new BadRequestException('Only submitted quotations can be revised');
    }

    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId, tenantId: quote.buyerTenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertBeforeDeadline(event);

    quote.status = 'draft';
    quote.submitIdempotencyKey = null;
    await this.quotations.save(quote);

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.revised',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: { revisionNumber: quote.revisionNumber },
    });

    return this.get(id, user);
  }

  private assertBeforeDeadline(event: SourcingEvent) {
    if (new Date() > new Date(event.responseDeadline)) {
      throw new BadRequestException('Response deadline has passed');
    }
  }

  private async snapshotVersion(
    manager: EntityManager,
    quote: SupplierQuotation,
    lines: SupplierQuotationLine[],
    versionNumber: number,
    submittedByUserId: string,
    submittedAt: Date,
  ) {
    const versionRepo = manager.getRepository(SupplierQuotationVersion);
    const version = await versionRepo.save(
      versionRepo.create({
        supplierQuotationId: quote.id,
        versionNumber,
        currency: quote.currency,
        validityDate: quote.validityDate,
        leadTimeDays: quote.leadTimeDays,
        totalAmount: asMoney(quote.totalAmount),
        submittedAt,
        submittedByUserId,
      }),
    );
    const versionLineRepo = manager.getRepository(SupplierQuotationVersionLine);
    for (const line of lines) {
      await versionLineRepo.save(
        versionLineRepo.create({
          supplierQuotationVersionId: version.id,
          sourcingEventLineId: line.sourcingEventLineId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal,
        }),
      );
    }
  }

  async submit(id: string, dto: SubmitSupplierQuotationDto, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);

    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');

    if (
      quote.status === 'submitted' &&
      quote.submitIdempotencyKey === dto.idempotencyKey
    ) {
      return this.get(id, user);
    }
    if (quote.status !== 'draft') {
      throw new BadRequestException('Only draft quotations can be submitted');
    }

    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId, tenantId: quote.buyerTenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertBeforeDeadline(event);

    const lines = await this.quoteLines.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });

    const submittedAt = new Date();
    const nextVersion = quote.revisionNumber + 1;

    await this.dataSource.transaction(async (manager) => {
      await this.snapshotVersion(
        manager,
        quote,
        lines,
        nextVersion,
        user.sub,
        submittedAt,
      );

      const quoteRepo = manager.getRepository(SupplierQuotation);
      quote.status = 'submitted';
      quote.revisionNumber = nextVersion;
      quote.submitIdempotencyKey = dto.idempotencyKey;
      quote.submittedAt = submittedAt;
      await quoteRepo.save(quote);
    });

    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-submit:${quote.id}:${nextVersion}`,
      eventType: 'supplier_quotation.submitted',
      payload: {
        quotationId: quote.id,
        versionNumber: nextVersion,
        sourcingEventId: quote.sourcingEventId,
        buyerTenantId: quote.buyerTenantId,
        supplierTenantId: quote.supplierTenantId,
        totalAmount: quote.totalAmount,
      },
    });

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.submitted',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: { versionNumber: nextVersion },
    });

    return this.get(id, user);
  }

  async withdraw(id: string, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status === 'withdrawn') return this.get(id, user);
    if (quote.status !== 'submitted') {
      throw new BadRequestException(
        'Only submitted quotations can be withdrawn',
      );
    }

    quote.status = 'withdrawn';
    await this.quotations.save(quote);

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.withdrawn',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
    });

    return this.get(id, user);
  }

  async listVersions(id: string, user: RequestUser) {
    await this.loadQuoteForUser(id, user);
    const versions = await this.versions.find({
      where: { supplierQuotationId: id },
      order: { versionNumber: 'ASC' },
    });

    const result = [];
    for (const version of versions) {
      const lines = await this.versionLines.find({
        where: { supplierQuotationVersionId: version.id },
        order: { createdAt: 'ASC' },
      });
      result.push({
        ...version,
        totalAmount: asMoney(version.totalAmount),
        lines: lines.map((row) => ({
          ...row,
          unitPrice: asMoney(row.unitPrice),
          taxAmount: asMoney(row.taxAmount),
          lineTotal: asMoney(row.lineTotal),
        })),
      });
    }
    return result;
  }

  async listClarifications(id: string, user: RequestUser) {
    await this.loadQuoteForUser(id, user);
    return this.clarifications.find({
      where: { supplierQuotationId: id },
      order: { createdAt: 'ASC' },
    });
  }

  async addClarification(
    id: string,
    dto: CreateQuotationClarificationDto,
    user: RequestUser,
  ) {
    const quote = await this.loadQuoteForUser(id, user);

    let authorRole: 'buyer' | 'supplier';
    if (user.role === 'supplier') {
      if (quote.supplierTenantId !== user.tenantId)
        throw new ForbiddenException();
      authorRole = 'supplier';
    } else if (user.role === 'buyer' || user.role === 'platform_admin') {
      authorRole = 'buyer';
    } else {
      throw new ForbiddenException();
    }

    const saved = await this.clarifications.save(
      this.clarifications.create({
        buyerTenantId: quote.buyerTenantId,
        supplierQuotationId: quote.id,
        authorRole,
        authorUserId: user.sub,
        message: dto.message.trim(),
      }),
    );

    await this.audit.log({
      tenantId:
        authorRole === 'buyer' ? quote.buyerTenantId : quote.supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.clarification_added',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: { clarificationId: saved.id, authorRole },
    });

    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-clarification:${saved.id}`,
      eventType: 'supplier_quotation.clarification_posted',
      payload: {
        quotationId: quote.id,
        clarificationId: saved.id,
        authorRole,
        buyerTenantId: quote.buyerTenantId,
        supplierTenantId: quote.supplierTenantId,
      },
    });

    return saved;
  }
}
