import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { FiscalYear } from '../../database/entities/fiscal-year.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import { assertFiscalPeriodOpenForDate } from './fiscal-period-lock';
import { generateMonthlyPeriods } from './generate-monthly-periods';

@Injectable()
export class FiscalService {
  constructor(
    @InjectRepository(FiscalYear)
    private readonly years: Repository<FiscalYear>,
    @InjectRepository(FiscalPeriod)
    private readonly periods: Repository<FiscalPeriod>,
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
      generateMonthlyPeriods(saved.id, saved.code, saved.startsOn).map((p) =>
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

  async listYears(user: RequestUser): Promise<FiscalYear[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return this.years.find({
      where: { tenantId: user.tenantId },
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
