import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { asMoney, parseMoney } from '../../common/money';
import { SourcingEvaluationCriterion } from '../../database/entities/sourcing-evaluation-criterion.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationEvaluationScore } from '../../database/entities/supplier-quotation-evaluation-score.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { assertRfqMutable } from './rfq-cancellation';
import type { SetEvaluationCriteriaDto } from './dto/set-evaluation-criteria.dto';
import type { UpsertQuotationScoresDto } from './dto/upsert-quotation-scores.dto';
import {
  assertWeightsSumTo100,
  computeWeightedTotal,
  effectiveScore,
} from './weighted-scoring';

@Injectable()
export class SourcingEvaluationService {
  constructor(
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEvaluationCriterion)
    private readonly criteria: Repository<SourcingEvaluationCriterion>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationEvaluationScore)
    private readonly scores: Repository<SupplierQuotationEvaluationScore>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private async loadEvent(
    eventId: string,
    tenantId: string,
  ): Promise<SourcingEvent> {
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    return event;
  }

  async listCriteria(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    await this.loadEvent(eventId, tenantId);
    const rows = await this.criteria.find({
      where: { sourcingEventId: eventId, tenantId },
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });
    return rows.map((row) => ({
      ...row,
      weightPercent: asMoney(row.weightPercent),
    }));
  }

  async setCriteria(
    eventId: string,
    dto: SetEvaluationCriteriaDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const event = await this.loadEvent(eventId, tenantId);
    assertRfqMutable(event);
    // Criteria stay editable after the event is sent (e.g. a sent RFQ
    // created without criteria) until scoring starts. Two hard guards:
    // replacing criteria would orphan recorded scores (they reference
    // criterion ids), and criteria are meaningless once an award is
    // approved. assertRfqMutable already blocks cancelled/closed RFQs.
    const approvedAward = await this.dataSource
      .getRepository(SourcingEventAward)
      .findOne({
        where: { sourcingEventId: eventId, tenantId, status: 'approved' },
      });
    if (approvedAward) {
      throw new BadRequestException(
        'Evaluation criteria cannot be changed after the award is approved',
      );
    }
    const eventQuoteIds = await this.quotations
      .find({
        where: { sourcingEventId: eventId, buyerTenantId: tenantId },
        select: ['id'],
      })
      .then((rows) => rows.map((r) => r.id));
    if (eventQuoteIds.length > 0) {
      const recorded = await this.scores
        .createQueryBuilder('score')
        .where('score.supplierQuotationId IN (:...ids)', {
          ids: eventQuoteIds,
        })
        .getCount();
      if (recorded > 0) {
        throw new BadRequestException(
          'Evaluation criteria cannot be changed after quotations have been scored',
        );
      }
    }

    const keys = dto.criteria.map((c) => c.criterionKey);
    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException('Duplicate criterion key');
    }

    const weights = dto.criteria.map((c) =>
      parseMoney(c.weightPercent, 'weightPercent'),
    );
    assertWeightsSumTo100(weights);

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SourcingEvaluationCriterion);
      await repo.delete({ sourcingEventId: eventId, tenantId });
      for (let i = 0; i < dto.criteria.length; i += 1) {
        const input = dto.criteria[i];
        await repo.save(
          repo.create({
            tenantId,
            sourcingEventId: eventId,
            criterionKey: input.criterionKey,
            label: input.label,
            weightPercent: parseMoney(input.weightPercent, 'weightPercent'),
            sortOrder: i,
          }),
        );
      }
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_evaluation.criteria_set',
      resourceType: 'sourcing_event',
      resourceId: eventId,
    });

    return this.listCriteria(eventId, user);
  }

  async upsertQuotationScores(
    eventId: string,
    quotationId: string,
    dto: UpsertQuotationScoresDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const event = await this.loadEvent(eventId, tenantId);
    assertRfqMutable(event);

    const quote = await this.quotations.findOne({
      where: {
        id: quotationId,
        buyerTenantId: tenantId,
        sourcingEventId: eventId,
      },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status !== 'submitted') {
      throw new BadRequestException('Only submitted quotations can be scored');
    }

    const criteria = await this.criteria.find({
      where: { sourcingEventId: eventId, tenantId },
    });
    if (criteria.length === 0) {
      throw new BadRequestException('Evaluation criteria not configured');
    }

    const criteriaByKey = new Map(criteria.map((c) => [c.criterionKey, c]));
    for (const row of dto.scores) {
      if (!criteriaByKey.has(row.criterionKey)) {
        throw new BadRequestException(`Unknown criterion ${row.criterionKey}`);
      }
      effectiveScore(row.score, row.isCompliant);
    }

    if (dto.scores.length !== criteria.length) {
      throw new BadRequestException('Scores required for every criterion');
    }

    await this.dataSource.transaction(async (manager) => {
      const scoreRepo = manager.getRepository(SupplierQuotationEvaluationScore);
      for (const row of dto.scores) {
        const criterion = criteriaByKey.get(row.criterionKey)!;
        const existing = await scoreRepo.findOne({
          where: {
            supplierQuotationId: quotationId,
            criterionId: criterion.id,
          },
        });
        const payload = scoreRepo.create({
          id: existing?.id,
          tenantId,
          supplierQuotationId: quotationId,
          criterionId: criterion.id,
          score: parseMoney(row.score, 'score'),
          isCompliant: row.isCompliant ?? null,
          evaluatedByUserId: user.sub,
        });
        await scoreRepo.save(payload);
      }
    });

    const total = computeWeightedTotal(
      criteria.map((c) => ({
        criterionKey: c.criterionKey,
        weightPercent: asMoney(c.weightPercent),
      })),
      dto.scores,
    );

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_evaluation.scores_saved',
      resourceType: 'supplier_quotation',
      resourceId: quotationId,
      metadata: { weightedTotal: total },
    });

    return { quotationId, weightedTotal: total };
  }

  async listResults(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    await this.loadEvent(eventId, tenantId);

    const criteria = await this.criteria.find({
      where: { sourcingEventId: eventId, tenantId },
      order: { sortOrder: 'ASC' },
    });
    if (criteria.length === 0) return [];

    const quotes = await this.quotations.find({
      where: {
        sourcingEventId: eventId,
        buyerTenantId: tenantId,
        status: 'submitted',
      },
    });

    const criterionWeights = criteria.map((c) => ({
      criterionKey: c.criterionKey,
      weightPercent: asMoney(c.weightPercent),
    }));

    const results = [];
    for (const quote of quotes) {
      const scoreRows = await this.scores.find({
        where: { supplierQuotationId: quote.id },
      });
      const criterionById = new Map(criteria.map((c) => [c.id, c]));
      const mapped = scoreRows.map((row) => {
        const criterion = criterionById.get(row.criterionId);
        if (!criterion) throw new BadRequestException('Criterion missing');
        return {
          criterionKey: criterion.criterionKey,
          score: asMoney(row.score),
          isCompliant: row.isCompliant,
        };
      });
      if (mapped.length !== criteria.length) continue;
      const weightedTotal = computeWeightedTotal(criterionWeights, mapped);
      results.push({
        quotationId: quote.id,
        documentNumber: quote.documentNumber,
        supplierTenantId: quote.supplierTenantId,
        totalAmount: asMoney(quote.totalAmount),
        weightedTotal,
        scores: mapped,
      });
    }

    results.sort((a, b) => Number(b.weightedTotal) - Number(a.weightedTotal));
    return results;
  }
}
