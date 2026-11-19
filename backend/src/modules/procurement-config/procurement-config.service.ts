import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ProcurementConfig,
  type ProcurementSettings,
} from '../../database/entities/procurement-config.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { PatchProcurementConfigDto } from './dto/patch-procurement-config.dto';

@Injectable()
export class ProcurementConfigService {
  constructor(
    @InjectRepository(ProcurementConfig)
    private readonly configs: Repository<ProcurementConfig>,
    private readonly audit: AuditService,
  ) {}

  async getMine(user: RequestUser): Promise<ProcurementConfig> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return this.ensureConfig(user.tenantId);
  }

  async patchMine(
    dto: PatchProcurementConfigDto,
    user: RequestUser,
  ): Promise<ProcurementConfig> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const config = await this.ensureConfig(user.tenantId);
    const patch: ProcurementSettings = {};
    if (dto.defaultCurrency !== undefined) {
      patch.defaultCurrency = dto.defaultCurrency.toUpperCase();
    }
    if (dto.defaultPaymentTermsDays !== undefined) {
      patch.defaultPaymentTermsDays = dto.defaultPaymentTermsDays;
    }
    if (dto.defaultIncoterm !== undefined) {
      patch.defaultIncoterm = dto.defaultIncoterm.toUpperCase();
    }
    if (dto.defaultTaxRatePercent !== undefined) {
      patch.defaultTaxRatePercent = dto.defaultTaxRatePercent;
    }

    config.settings = { ...config.settings, ...patch };
    const saved = await this.configs.save(config);

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'procurement_config.updated',
      resourceType: 'procurement_config',
      resourceId: saved.id,
    });
    return saved;
  }

  private async ensureConfig(tenantId: string): Promise<ProcurementConfig> {
    let config = await this.configs.findOne({ where: { tenantId } });
    if (!config) {
      config = await this.configs.save(
        this.configs.create({
          tenantId,
          settings: { defaultCurrency: 'VND' },
        }),
      );
    }
    return config;
  }
}
