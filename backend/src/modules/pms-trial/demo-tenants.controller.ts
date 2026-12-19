import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApiTags } from '@nestjs/swagger';
import { Repository } from 'typeorm';
import { Roles } from '../../common/decorators/roles.decorator';
import { DemoTrialRequest } from '../../database/entities/demo-trial-request.entity';
import { listDemoIndustries } from './demo/demo-industry.registry';
import { DemoProvisioningService } from './demo/demo-provisioning.service';

@ApiTags('demo-tenants')
@Roles('platform_admin')
@Controller('demo-tenants')
export class DemoTenantsController {
  constructor(
    @InjectRepository(DemoTrialRequest)
    private readonly trials: Repository<DemoTrialRequest>,
    private readonly provisioning: DemoProvisioningService,
  ) {}

  @Get('industries')
  industries() {
    return { items: listDemoIndustries() };
  }

  @Get()
  async list() {
    const rows = await this.trials.find({
      order: { createdAt: 'DESC' },
      take: 100,
    });
    const counts = {
      total: rows.length,
      active: rows.filter((row) => row.status === 'active').length,
      generating: rows.filter((row) => row.status === 'provisioning').length,
      failed: rows.filter((row) => row.status === 'failed').length,
      expired: rows.filter((row) => row.status === 'expired').length,
    };
    return {
      counts,
      items: rows.map((row) => this.present(row)),
    };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return this.present(await this.require(id));
  }

  @Get(':id/progress')
  async progress(@Param('id', ParseUUIDPipe) id: string) {
    const row = await this.require(id);
    return {
      id: row.id,
      status: row.status,
      generationStatus: row.generationStatus,
      progress: row.progress,
      error: row.generationError,
    };
  }

  @Get(':id/coverage')
  async coverage(@Param('id', ParseUUIDPipe) id: string) {
    const row = await this.require(id);
    return { id: row.id, coverage: row.progress?.coverage ?? [] };
  }

  @Post(':id/retry')
  retry(@Param('id', ParseUUIDPipe) id: string) {
    return this.provisioning.retry(id);
  }

  @Post(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.provisioning.cancel(id);
  }

  private async require(id: string): Promise<DemoTrialRequest> {
    const row = await this.trials.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Demo tenant request not found');
    return row;
  }

  private present(row: DemoTrialRequest) {
    return {
      id: row.id,
      companyName: row.companyName,
      customerName: row.customerName,
      industries: row.industries,
      companySize: row.companySize,
      dataVolume: row.dataVolume,
      aiModel: row.aiModel,
      status: row.status,
      generationStatus: row.generationStatus,
      progress: row.progress,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      activatedAt: row.activatedAt,
      buyerTenantId: row.buyerTenantId,
      supplierTenantId: row.supplierTenantId,
    };
  }
}
