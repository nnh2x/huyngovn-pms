import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { addMoney, asMoney, parseMoney } from '../../common/money';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import type { CreateSupplierQuotationDto } from './dto/create-supplier-quotation.dto';
import type { SubmitSupplierQuotationDto } from './dto/submit-supplier-quotation.dto';
import { computeQuoteLineTotal } from './quote-line-total';

@Injectable()
export class SupplierQuotationsService {
  constructor(
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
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

    const lineIds = dto.lines.map((l) => l.sourcingEventLineId);
    if (new Set(lineIds).size !== lineIds.length) {
      throw new BadRequestException('Duplicate sourcing event line');
    }

    const eventLines = await this.eventLines.find({
      where: {
        tenantId: invitation.tenantId,
        sourcingEventId: event.id,
        id: In(lineIds),
      },
    });
    if (eventLines.length !== lineIds.length) {
      throw new BadRequestException('Sourcing event line not found');
    }

    const seq = await this.sequences.next(user, 'supplier_quotation');
    const documentNumber = `QT-${String(seq.value).padStart(6, '0')}`;

    const lineTotals = dto.lines.map((line) =>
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
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    const lines = await this.quoteLines.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });
    return {
      ...quote,
      totalAmount: asMoney(quote.totalAmount),
      lines: lines.map((row) => ({
        ...row,
        unitPrice: asMoney(row.unitPrice),
        taxAmount: asMoney(row.taxAmount),
        lineTotal: asMoney(row.lineTotal),
      })),
    };
  }

  private assertBeforeDeadline(event: SourcingEvent) {
    if (new Date() > new Date(event.responseDeadline)) {
      throw new BadRequestException('Response deadline has passed');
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

    quote.status = 'submitted';
    quote.submitIdempotencyKey = dto.idempotencyKey;
    quote.submittedAt = new Date();
    await this.quotations.save(quote);

    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-submit:${quote.id}`,
      eventType: 'supplier_quotation.submitted',
      payload: {
        quotationId: quote.id,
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
}
