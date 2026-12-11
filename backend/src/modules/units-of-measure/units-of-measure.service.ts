import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { UnitOfMeasure } from '../../database/entities/unit-of-measure.entity';
import { UomConversion } from '../../database/entities/uom-conversion.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateUnitOfMeasureDto } from './dto/create-unit-of-measure.dto';
import type { CreateUomConversionDto } from './dto/create-uom-conversion.dto';
import type { UpdateUnitOfMeasureDto } from './dto/update-unit-of-measure.dto';

@Injectable()
export class UnitsOfMeasureService {
  constructor(
    @InjectRepository(UnitOfMeasure)
    private readonly units: Repository<UnitOfMeasure>,
    @InjectRepository(UomConversion)
    private readonly conversions: Repository<UomConversion>,
    private readonly audit: AuditService,
  ) {}

  async createUnit(
    dto: CreateUnitOfMeasureDto,
    user: RequestUser,
  ): Promise<UnitOfMeasure> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const code = dto.code.trim().toUpperCase();
    const dup = await this.units.findOne({
      where: { tenantId: user.tenantId, code },
    });
    if (dup) throw new ConflictException('Unit code already exists in tenant');

    const entity = this.units.create({
      tenantId: user.tenantId,
      code,
      name: dto.name.trim(),
      decimalPrecision: dto.decimalPrecision ?? 4,
      roundingPolicy: dto.roundingPolicy ?? 'half_up',
      status: 'active',
    });
    const saved = await this.units.save(entity);

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'unit_of_measure.created',
      resourceType: 'unit_of_measure',
      resourceId: saved.id,
    });
    return saved;
  }

  async listUnits(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<UnitOfMeasure[] | PaginatedResult<UnitOfMeasure>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const q = search?.trim();
    const where = q
      ? [
          { tenantId: user.tenantId, code: ILike(`%${q}%`) },
          { tenantId: user.tenantId, name: ILike(`%${q}%`) },
        ]
      : { tenantId: user.tenantId };
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.units.findAndCount({
        where,
        order: { code: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.units.find({
      where,
      order: { code: 'ASC' },
    });
  }

  async getUnit(id: string, user: RequestUser): Promise<UnitOfMeasure> {
    const unit = await this.requireUnit(id);
    assertTenantAccess(unit.tenantId, user);
    return unit;
  }

  async updateUnit(
    id: string,
    dto: UpdateUnitOfMeasureDto,
    user: RequestUser,
  ): Promise<UnitOfMeasure> {
    const unit = await this.requireUnit(id);
    assertTenantAccess(unit.tenantId, user);

    if (dto.name !== undefined) unit.name = dto.name.trim();
    if (dto.decimalPrecision !== undefined)
      unit.decimalPrecision = dto.decimalPrecision;
    if (dto.roundingPolicy !== undefined)
      unit.roundingPolicy = dto.roundingPolicy;
    if (dto.status !== undefined) unit.status = dto.status;

    const saved = await this.units.save(unit);
    await this.audit.log({
      tenantId: unit.tenantId,
      actorUserId: user.sub,
      action: 'unit_of_measure.updated',
      resourceType: 'unit_of_measure',
      resourceId: saved.id,
    });
    return saved;
  }

  async deleteUnit(id: string, user: RequestUser) {
    const unit = await this.requireUnit(id);
    assertTenantAccess(unit.tenantId, user);
    const usedByConversion = await this.conversions.count({
      where: [{ fromUomId: id }, { toUomId: id }],
    });
    if (usedByConversion > 0) {
      throw new BadRequestException(
        'Unit is used by conversions and cannot be deleted',
      );
    }
    await this.units.delete({ id });
    await this.audit.log({
      tenantId: unit.tenantId,
      actorUserId: user.sub,
      action: 'unit_of_measure.deleted',
      resourceType: 'unit_of_measure',
      resourceId: id,
      metadata: { code: unit.code },
    });
    return { id, deleted: true };
  }

  async deleteConversion(id: string, user: RequestUser) {
    const conversion = await this.conversions.findOne({ where: { id } });
    if (!conversion) throw new NotFoundException('Conversion not found');
    assertTenantAccess(conversion.tenantId, user);
    await this.conversions.delete({ id });
    await this.audit.log({
      tenantId: conversion.tenantId,
      actorUserId: user.sub,
      action: 'uom_conversion.deleted',
      resourceType: 'uom_conversion',
      resourceId: id,
    });
    return { id, deleted: true };
  }

  async listConversions(
    user: RequestUser,
    query?: PaginationQueryDto,
  ): Promise<UomConversion[] | PaginatedResult<UomConversion>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.conversions.findAndCount({
        where: { tenantId: user.tenantId },
        order: { createdAt: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.conversions.find({
      where: { tenantId: user.tenantId },
      order: { createdAt: 'ASC' },
    });
  }

  async createConversion(
    dto: CreateUomConversionDto,
    user: RequestUser,
  ): Promise<UomConversion> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    if (dto.fromUomId === dto.toUomId) {
      throw new BadRequestException('From and to units must differ');
    }

    const from = await this.units.findOne({
      where: { id: dto.fromUomId, tenantId: user.tenantId },
    });
    const to = await this.units.findOne({
      where: { id: dto.toUomId, tenantId: user.tenantId },
    });
    if (!from || !to)
      throw new NotFoundException('One or both units not found');
    if (from.status !== 'active' || to.status !== 'active') {
      throw new BadRequestException('Both units must be active');
    }

    const dup = await this.conversions.findOne({
      where: {
        tenantId: user.tenantId,
        fromUomId: dto.fromUomId,
        toUomId: dto.toUomId,
      },
    });
    if (dup)
      throw new ConflictException('Conversion already exists for this pair');

    const entity = this.conversions.create({
      tenantId: user.tenantId,
      fromUomId: dto.fromUomId,
      toUomId: dto.toUomId,
      factor: String(dto.factor),
    });
    const saved = await this.conversions.save(entity);

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'uom_conversion.created',
      resourceType: 'uom_conversion',
      resourceId: saved.id,
    });
    return saved;
  }

  private async requireUnit(id: string): Promise<UnitOfMeasure> {
    const unit = await this.units.findOne({ where: { id } });
    if (!unit) throw new NotFoundException('Unit of measure not found');
    return unit;
  }
}
