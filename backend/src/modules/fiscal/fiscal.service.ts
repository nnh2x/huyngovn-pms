import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, ILike, In, Repository } from 'typeorm';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { FiscalYear } from '../../database/entities/fiscal-year.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import type { UpdateFiscalYearDto } from './dto/update-fiscal-year.dto';
import { assertFiscalPeriodOpenForDate } from './fiscal-period-lock';
import { generateQuarterlyPeriods } from './generate-quarterly-periods';

@Injectable()
export class FiscalService {
  constructor(
    @InjectRepository(FiscalYear)
    private readonly years: Repository<FiscalYear>,
    @InjectRepository(FiscalPeriod)
    private readonly periods: Repository<FiscalPeriod>,
    @InjectRepository(BudgetAccount)
    private readonly budgetAccounts: Repository<BudgetAccount>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async createYear(
    dto: CreateFiscalYearDto,
    user: RequestUser,
  ): Promise<FiscalYear> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    if (dto.endsOn < dto.startsOn) {
      throw new BadRequestException('endsOn must be on or after startsOn');
    }

    const existing = await this.years.findOne({
      where: { tenantId: user.tenantId, code: dto.code.trim() },
    });
    if (existing) throw new ConflictException('Fiscal year code exists');

    const year = this.years.create({
      tenantId: user.tenantId,
      code: dto.code.trim(),
      startsOn: dto.startsOn,
      endsOn: dto.endsOn,
      status: 'open',
    });
    const saved = await this.years.save(year);
    await this.periods.save(
      generateQuarterlyPeriods(saved.id, saved.code, saved.startsOn).map((p) =>
        this.periods.create(p),
      ),
    );

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'fiscal_year.created',
      resourceType: 'fiscal_year',
      resourceId: saved.id,
    });
    return this.getYear(saved.id, user);
  }

  async listYears(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<FiscalYear[] | PaginatedResult<FiscalYear>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const q = search?.trim();
    const where = q
      ? { tenantId: user.tenantId, code: ILike(`%${q}%`) }
      : { tenantId: user.tenantId };
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.years.findAndCount({
        where,
        relations: { periods: true },
        order: { code: 'DESC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.years.find({
      where,
      relations: { periods: true },
      order: { code: 'DESC' },
    });
  }

  async getYear(id: string, user: RequestUser): Promise<FiscalYear> {
    const year = await this.requireYear(id);
    assertTenantAccess(year.tenantId, user);
    return this.years.findOneOrFail({
      where: { id },
      relations: { periods: true },
    });
  }

  async updateYear(
    id: string,
    dto: UpdateFiscalYearDto,
    user: RequestUser,
  ): Promise<FiscalYear> {
    const year = await this.requireYear(id);
    assertTenantAccess(year.tenantId, user);

    const nextStartsOn = dto.startsOn ?? year.startsOn;
    const nextEndsOn = dto.endsOn ?? year.endsOn;
    if (nextEndsOn < nextStartsOn) {
      throw new BadRequestException('endsOn must be on or after startsOn');
    }
    const datesChanged =
      nextStartsOn !== year.startsOn || nextEndsOn !== year.endsOn;
    if (datesChanged) {
      const periodCount = await this.periods.count({
        where: { fiscalYearId: year.id },
      });
      if (periodCount > 0) {
        throw new BadRequestException(
          'Fiscal year dates are locked once periods exist',
        );
      }
    }
    if (dto.code && dto.code.trim() !== year.code) {
      const dup = await this.years.findOne({
        where: { tenantId: year.tenantId, code: dto.code.trim() },
      });
      if (dup) throw new ConflictException('Fiscal year code exists');
      year.code = dto.code.trim();
    }
    year.startsOn = nextStartsOn;
    year.endsOn = nextEndsOn;
    const saved = await this.years.save(year);
    await this.audit.log({
      tenantId: year.tenantId,
      actorUserId: user.sub,
      action: 'fiscal_year.updated',
      resourceType: 'fiscal_year',
      resourceId: saved.id,
    });
    return this.getYear(saved.id, user);
  }

  async deleteYear(id: string, user: RequestUser) {
    const year = await this.requireYear(id);
    assertTenantAccess(year.tenantId, user);
    const periods = await this.periods.find({
      where: { fiscalYearId: year.id },
      select: ['id'],
    });
    const periodIds = periods.map((p) => p.id);
    const accountCount = periodIds.length
      ? await this.budgetAccounts.count({
          where: { fiscalPeriodId: In(periodIds) },
        })
      : 0;
    if (accountCount > 0) {
      throw new BadRequestException(
        'Fiscal year has budget accounts and cannot be deleted',
      );
    }
    await this.dataSource.transaction(async (manager) => {
      if (periodIds.length) {
        await manager.delete(FiscalPeriod, { fiscalYearId: year.id });
      }
      await manager.delete(FiscalYear, { id });
    });
    await this.audit.log({
      tenantId: year.tenantId,
      actorUserId: user.sub,
      action: 'fiscal_year.deleted',
      resourceType: 'fiscal_year',
      resourceId: id,
      metadata: { code: year.code },
    });
    return { id, deleted: true };
  }

  async closePeriod(
    periodId: string,
    user: RequestUser,
  ): Promise<FiscalPeriod> {
    const period = await this.periods.findOne({
      where: { id: periodId },
      relations: { fiscalYear: true },
    });
    if (!period) throw new NotFoundException('Period not found');
    assertTenantAccess(period.fiscalYear.tenantId, user);
    period.status = 'closed';
    const saved = await this.periods.save(period);
    await this.audit.log({
      tenantId: period.fiscalYear.tenantId,
      actorUserId: user.sub,
      action: 'fiscal_period.closed',
      resourceType: 'fiscal_period',
      resourceId: saved.id,
    });
    return saved;
  }

  async validateDate(
    isoDate: string,
    user: RequestUser,
  ): Promise<{ allowed: true; periodCode: string }> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const year = await this.years.findOne({
      where: { tenantId: user.tenantId, status: 'open' },
      order: { createdAt: 'DESC' },
    });
    if (!year) throw new BadRequestException('No open fiscal year');
    const periods = await this.periods.find({
      where: { fiscalYearId: year.id },
    });
    const period = assertFiscalPeriodOpenForDate(year, periods, isoDate);
    return { allowed: true, periodCode: period.code };
  }

  private async requireYear(id: string): Promise<FiscalYear> {
    const year = await this.years.findOne({ where: { id } });
    if (!year) throw new NotFoundException('Fiscal year not found');
    return year;
  }
}
