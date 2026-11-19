import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  isPositiveMoney,
  parseMoney,
  subMoney,
} from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import {
  PurchaseRequisition,
  type PurchaseRequisitionStatus,
} from '../../database/entities/purchase-requisition.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { appendBudgetLedger } from '../budget-ledger/budget-ledger';
import type { CreatePurchaseRequisitionDto } from './dto/create-purchase-requisition.dto';
import type { ReplacePurchaseRequisitionLinesDto } from './dto/replace-purchase-requisition-lines.dto';
import type { SubmitPurchaseRequisitionDto } from './dto/submit-purchase-requisition.dto';
import {
  canReserveAmount,
  releaseReserveAmount,
  snapshotFromBalances,
} from './pr-budget-reserve';

const TERMINAL: PurchaseRequisitionStatus[] = [
  'cancelled',
  'recalled',
  'rejected',
];

type LineInput = CreatePurchaseRequisitionDto['lines'][number];

@Injectable()
export class PurchaseRequisitionsService {
  constructor(
    @InjectRepository(PurchaseRequisition)
    private readonly prs: Repository<PurchaseRequisition>,
    @InjectRepository(PurchaseRequisitionLine)
    private readonly lines: Repository<PurchaseRequisitionLine>,
    @InjectRepository(PrBudgetReservation)
    private readonly reservations: Repository<PrBudgetReservation>,
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(FiscalPeriod)
    private readonly fiscalPeriods: Repository<FiscalPeriod>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
  ) {}

  private writeLockOption():
    { lock: { mode: 'pessimistic_write' } } | Record<string, never> {
    return this.dataSource.options.type === 'postgres'
      ? { lock: { mode: 'pessimistic_write' } }
      : {};
  }

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async create(dto: CreatePurchaseRequisitionDto, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    await this.assertFiscalPeriodOpen(dto.fiscalPeriodId, tenantId);
    this.validateLineInputs(dto.lines);

    const seq = await this.sequences.next(user, 'purchase_requisition');
    const documentNumber = `PR-${String(seq.value).padStart(6, '0')}`;

    const pr = await this.prs.save(
      this.prs.create({
        tenantId,
        documentNumber,
        status: 'draft',
        fiscalPeriodId: dto.fiscalPeriodId,
        submitIdempotencyKey: null,
        lineVersion: 1,
        createdByUserId: user.sub,
      }),
    );

    await this.insertLines(this.dataSource.manager, pr, tenantId, dto.lines);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_requisition.created',
      resourceType: 'purchase_requisition',
      resourceId: pr.id,
    });

    return this.get(pr.id, user);
  }

  async get(id: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    const lines = await this.lines.find({
      where: { purchaseRequisitionId: pr.id },
      order: { lineNumber: 'ASC' },
    });
    const reservations = await this.reservations.find({
      where: { purchaseRequisitionId: pr.id, status: 'active' },
      order: { createdAt: 'ASC' },
    });
    return { ...pr, lines, reservations };
  }

  async listReservations(
    prId: string,
    user: RequestUser,
  ): Promise<PrBudgetReservation[]> {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id: prId, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    return this.reservations.find({
      where: { purchaseRequisitionId: pr.id },
      order: { createdAt: 'ASC' },
    });
  }

  async replaceLines(
    id: string,
    dto: ReplacePurchaseRequisitionLinesDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    this.validateLineInputs(dto.lines);

    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (TERMINAL.includes(pr.status)) {
        throw new BadRequestException('Purchase requisition is closed');
      }
      if (pr.lineVersion !== dto.lineVersion) {
        throw new ConflictException('Stale line version');
      }

      let createdLines: PurchaseRequisitionLine[] = [];
      if (pr.status === 'submitted') {
        await this.rebalanceReservations(
          manager,
          pr,
          tenantId,
          dto.lines,
          user,
        );
      }

      await manager
        .getRepository(PurchaseRequisitionLine)
        .delete({ purchaseRequisitionId: pr.id });
      await this.insertLines(manager, pr, tenantId, dto.lines);
      createdLines = await manager.getRepository(PurchaseRequisitionLine).find({
        where: { purchaseRequisitionId: pr.id },
        order: { lineNumber: 'ASC' },
      });

      pr.lineVersion += 1;
      if (pr.status === 'submitted') {
        await this.createActiveReservations(
          manager,
          pr,
          createdLines,
          tenantId,
        );
      }
      await prRepo.save(pr);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'purchase_requisition.lines_updated',
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
      });

      return this.get(id, user);
    });
  }

  async submit(
    id: string,
    dto: SubmitPurchaseRequisitionDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);

    if (dto.idempotencyKey) {
      const prior = await this.prs.findOne({
        where: {
          tenantId,
          submitIdempotencyKey: dto.idempotencyKey,
          status: 'submitted',
        },
      });
      if (prior) return this.get(prior.id, user);
    }

    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (pr.status === 'submitted') {
        if (
          dto.idempotencyKey &&
          pr.submitIdempotencyKey === dto.idempotencyKey
        ) {
          return this.get(id, user);
        }
        throw new ConflictException('Purchase requisition already submitted');
      }
      if (pr.status !== 'draft') {
        throw new BadRequestException('Only draft PRs can be submitted');
      }

      const lineRows = await manager
        .getRepository(PurchaseRequisitionLine)
        .find({
          where: { purchaseRequisitionId: pr.id },
          order: { lineNumber: 'ASC' },
        });
      if (lineRows.length === 0) {
        throw new BadRequestException('Purchase requisition has no lines');
      }

      const deltas = this.reserveDeltasFromLines(lineRows);
      await this.applyReserveDeltas(
        manager,
        tenantId,
        deltas,
        user,
        `pr:${pr.id}:submit:${dto.idempotencyKey ?? pr.lineVersion}`,
        pr.id,
      );
      await this.createActiveReservations(manager, pr, lineRows, tenantId);

      pr.status = 'submitted';
      pr.submitIdempotencyKey = dto.idempotencyKey ?? null;
      await prRepo.save(pr);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'purchase_requisition.submitted',
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
        metadata: { idempotencyKey: dto.idempotencyKey ?? null },
      });

      return this.get(id, user);
    });
  }

  async release(
    id: string,
    reason: 'cancel' | 'recall' | 'reject',
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const statusMap = {
      cancel: 'cancelled',
      recall: 'recalled',
      reject: 'rejected',
    } as const;

    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (TERMINAL.includes(pr.status)) {
        return this.get(id, user);
      }

      if (pr.status === 'submitted') {
        await this.releaseActiveReservations(
          manager,
          pr,
          tenantId,
          reason,
          user,
        );
      }

      pr.status = statusMap[reason];
      await prRepo.save(pr);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: `purchase_requisition.${reason}`,
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
      });

      return this.get(id, user);
    });
  }

  private async rebalanceReservations(
    manager: EntityManager,
    pr: PurchaseRequisition,
    tenantId: string,
    inputs: LineInput[],
    user: RequestUser,
  ): Promise<void> {
    const lineRepo = manager.getRepository(PurchaseRequisitionLine);
    const resRepo = manager.getRepository(PrBudgetReservation);

    const currentLines = await lineRepo.find({
      where: { purchaseRequisitionId: pr.id },
    });
    const active = await resRepo.find({
      where: { purchaseRequisitionId: pr.id, status: 'active' },
    });
    const reservationByLineId = new Map(
      active.map((r) => [r.purchaseRequisitionLineId, r]),
    );
    const lineByNumber = new Map(currentLines.map((l) => [l.lineNumber, l]));

    const deltas: { budgetAccountId: string; delta: string }[] = [];

    for (const input of inputs) {
      const current = lineByNumber.get(input.lineNumber);
      const newAmount = parseMoney(input.amount);
      if (!current) {
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: newAmount,
        });
        continue;
      }
      const reservation = reservationByLineId.get(current.id);
      if (!reservation) {
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: newAmount,
        });
        continue;
      }
      if (reservation.budgetAccountId !== input.budgetAccountId) {
        deltas.push({
          budgetAccountId: reservation.budgetAccountId,
          delta: subMoney('0.00', reservation.amount),
        });
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: newAmount,
        });
      } else {
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: subMoney(newAmount, reservation.amount),
        });
      }
    }

    for (const line of currentLines) {
      if (!inputs.some((i) => i.lineNumber === line.lineNumber)) {
        const reservation = reservationByLineId.get(line.id);
        if (reservation) {
          deltas.push({
            budgetAccountId: reservation.budgetAccountId,
            delta: subMoney('0.00', reservation.amount),
          });
        }
      }
    }

    await this.applyReserveDeltas(
      manager,
      tenantId,
      deltas,
      user,
      `pr:${pr.id}:lines:${pr.lineVersion + 1}`,
      pr.id,
    );

    for (const row of active) {
      await this.markReservationReleased(resRepo, row, 'adjust');
    }
  }

  private reserveDeltasFromLines(
    lineRows: PurchaseRequisitionLine[],
  ): { budgetAccountId: string; delta: string }[] {
    const byAccount = new Map<string, string>();
    for (const line of lineRows) {
      const prev = byAccount.get(line.budgetAccountId) ?? '0.00';
      byAccount.set(line.budgetAccountId, addMoney(prev, asMoney(line.amount)));
    }
    return [...byAccount.entries()].map(([budgetAccountId, delta]) => ({
      budgetAccountId,
      delta,
    }));
  }

  private async createActiveReservations(
    manager: EntityManager,
    pr: PurchaseRequisition,
    lineRows: PurchaseRequisitionLine[],
    tenantId: string,
  ): Promise<void> {
    const resRepo = manager.getRepository(PrBudgetReservation);
    for (const line of lineRows) {
      await resRepo.save(
        resRepo.create({
          tenantId,
          purchaseRequisitionId: pr.id,
          purchaseRequisitionLineId: line.id,
          budgetAccountId: line.budgetAccountId,
          amount: asMoney(line.amount),
          status: 'active',
          lineVersion: pr.lineVersion,
          releaseReason: null,
          releasedAt: null,
        }),
      );
    }
  }

  private async applyReserveDeltas(
    manager: EntityManager,
    tenantId: string,
    deltas: { budgetAccountId: string; delta: string }[],
    user: RequestUser,
    eventKey: string,
    sourceId: string,
  ): Promise<void> {
    const byAccount = new Map<string, string>();
    for (const row of deltas) {
      const delta = row.delta;
      if (compareMoney(delta, '0.00') === 0) continue;
      const prev = byAccount.get(row.budgetAccountId) ?? '0.00';
      byAccount.set(row.budgetAccountId, addMoney(prev, delta));
    }

    const accountIds = [...byAccount.keys()].sort();
    const accountRepo = manager.getRepository(BudgetAccount);

    for (const accountId of accountIds) {
      const delta = byAccount.get(accountId)!;
      const account = await accountRepo.findOne({
        where: { id: accountId, tenantId },
        ...this.writeLockOption(),
      });
      if (!account) throw new BadRequestException('Budget account not found');
      if (account.status !== 'active')
        throw new BadRequestException('Budget account inactive');

      if (compareMoney(delta, '0.00') > 0) {
        const snapshot = snapshotFromBalances({
          allocatedAmount: account.allocatedAmount,
          reservedAmount: account.reservedAmount,
          committedAmount: account.committedAmount,
          consumedAmount: account.consumedAmount,
        });
        const check = canReserveAmount({
          additionalReserve: delta,
          snapshot,
          overspendPolicy: account.overspendPolicy,
        });
        if (!check.allowed) {
          throw new ConflictException('Insufficient budget for PR reservation');
        }
        account.reservedAmount = addMoney(
          asMoney(account.reservedAmount),
          delta,
        );
      } else {
        const releaseAmount = subMoney('0.00', delta);
        account.reservedAmount = releaseReserveAmount(
          asMoney(account.reservedAmount),
          releaseAmount,
        );
      }
      await accountRepo.save(account);
      await appendBudgetLedger(manager, account, {
        eventType: compareMoney(delta, '0.00') > 0 ? 'reserve' : 'release',
        eventKey: `${eventKey}:${account.id}`,
        sourceType: 'purchase_requisition',
        sourceId,
        deltas: { reserved: delta },
        userId: user.sub,
      });
    }

    if (byAccount.size > 0) {
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'pr_budget.reserve_delta',
        resourceType: 'budget_account',
        resourceId: accountIds.join(','),
      });
    }
  }

  private async releaseActiveReservations(
    manager: EntityManager,
    pr: PurchaseRequisition,
    tenantId: string,
    reason: 'cancel' | 'recall' | 'reject',
    user: RequestUser,
  ): Promise<void> {
    const resRepo = manager.getRepository(PrBudgetReservation);
    const active = await resRepo.find({
      where: { purchaseRequisitionId: pr.id, status: 'active' },
    });
    const deltas = active.map((r) => ({
      budgetAccountId: r.budgetAccountId,
      delta: subMoney(
        '0.00',
        subMoney(asMoney(r.amount), asMoney(r.committedAmount)),
      ),
    }));
    await this.applyReserveDeltas(
      manager,
      tenantId,
      deltas,
      user,
      `pr:${pr.id}:${reason}`,
      pr.id,
    );
    for (const row of active) {
      await this.markReservationReleased(resRepo, row, reason);
    }
  }

  private async markReservationReleased(
    resRepo: Repository<PrBudgetReservation>,
    row: PrBudgetReservation,
    reason: PrBudgetReservation['releaseReason'],
  ): Promise<void> {
    row.status = 'released';
    row.releaseReason = reason;
    row.releasedAt = new Date();
    await resRepo.save(row);
  }

  private async insertLines(
    manager: EntityManager,
    pr: PurchaseRequisition,
    tenantId: string,
    inputs: LineInput[],
  ): Promise<void> {
    const lineRepo = manager.getRepository(PurchaseRequisitionLine);
    for (const input of inputs) {
      await lineRepo.save(
        lineRepo.create({
          tenantId,
          purchaseRequisitionId: pr.id,
          lineNumber: input.lineNumber,
          budgetAccountId: input.budgetAccountId,
          amount: parseMoney(input.amount),
          description: input.description?.trim() ?? null,
        }),
      );
    }
  }

  private validateLineInputs(lines: LineInput[]): void {
    const seen = new Set<number>();
    for (const line of lines) {
      if (seen.has(line.lineNumber)) {
        throw new BadRequestException('Duplicate line number');
      }
      seen.add(line.lineNumber);
      if (!isPositiveMoney(parseMoney(line.amount))) {
        throw new BadRequestException('Line amount must be positive');
      }
    }
  }

  private async assertFiscalPeriodOpen(
    fiscalPeriodId: string,
    tenantId: string,
  ): Promise<void> {
    const period = await this.fiscalPeriods.findOne({
      where: { id: fiscalPeriodId },
      relations: { fiscalYear: true },
    });
    if (!period?.fiscalYear || period.fiscalYear.tenantId !== tenantId) {
      throw new BadRequestException('Fiscal period not found in tenant');
    }
    if (period.fiscalYear.status === 'closed' || period.status === 'closed') {
      throw new BadRequestException('Fiscal period is closed');
    }
  }
}
