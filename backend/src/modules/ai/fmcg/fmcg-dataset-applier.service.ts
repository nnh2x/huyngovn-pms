import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ItemCategory } from '../../../database/entities/item-category.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import { UnitOfMeasure } from '../../../database/entities/unit-of-measure.entity';
import { AuditService } from '../../common-services/audit.service';
import type { FmcgGeneratedDataset } from './fmcg-dataset.validator';

export type FmcgApplySummary = {
  tenantId: string;
  categoriesUpserted: number;
  unitsUpserted: number;
  itemsUpserted: number;
  kpis: FmcgGeneratedDataset['kpis'];
};

@Injectable()
export class FmcgDatasetApplierService {
  constructor(
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    @InjectRepository(UnitOfMeasure)
    private readonly units: Repository<UnitOfMeasure>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    private readonly audit: AuditService,
  ) {}

  async apply(
    tenantId: string,
    dataset: FmcgGeneratedDataset,
    actorUserId: string,
  ): Promise<FmcgApplySummary> {
    let categoriesUpserted = 0;
    let unitsUpserted = 0;
    let itemsUpserted = 0;

    for (const row of dataset.categories) {
      const existing = await this.categories.findOne({
        where: { tenantId, code: row.code },
      });
      if (existing) {
        existing.name = row.name;
        await this.categories.save(existing);
      } else {
        await this.categories.save(
          this.categories.create({
            tenantId,
            code: row.code,
            name: row.name,
            status: 'active',
          }),
        );
      }
      categoriesUpserted += 1;
    }

    for (const row of dataset.units) {
      const existing = await this.units.findOne({
        where: { tenantId, code: row.code },
      });
      if (existing) {
        existing.name = row.name;
        await this.units.save(existing);
      } else {
        await this.units.save(
          this.units.create({
            tenantId,
            code: row.code,
            name: row.name,
            decimalPrecision: 4,
            roundingPolicy: 'half_up',
            status: 'active',
          }),
        );
      }
      unitsUpserted += 1;
    }

    const categoryByCode = new Map(
      (
        await this.categories.find({
          where: { tenantId },
        })
      ).map((c) => [c.code, c]),
    );

    for (const row of dataset.items) {
      const category = categoryByCode.get(row.categoryCode);
      const existing = await this.items.findOne({
        where: { tenantId, itemCode: row.itemCode },
      });
      const technicalSpecs: Record<string, unknown> = {
        referenceUnitPriceVnd: row.unitPriceVnd,
        source: 'fmcg-ai-v1',
      };
      if (row.brand) technicalSpecs.brand = row.brand;
      if (row.packSize) technicalSpecs.packSize = row.packSize;

      if (existing) {
        existing.name = row.name;
        existing.categoryId = category?.id ?? null;
        existing.defaultUomCode = row.uomCode;
        existing.defaultTaxRate = row.taxRatePercent.toFixed(2);
        existing.technicalSpecs = technicalSpecs;
        await this.items.save(existing);
      } else {
        await this.items.save(
          this.items.create({
            tenantId,
            itemCode: row.itemCode,
            name: row.name,
            itemType: 'goods',
            categoryId: category?.id ?? null,
            defaultUomCode: row.uomCode,
            defaultTaxRate: row.taxRatePercent.toFixed(2),
            technicalSpecs,
            nonCatalogRequest: false,
            status: 'active',
          }),
        );
      }
      itemsUpserted += 1;
    }

    await this.audit.log({
      tenantId,
      actorUserId,
      action: 'fmcg_dataset.applied',
      resourceType: 'tenant',
      resourceId: tenantId,
      metadata: {
        skuCount: dataset.items.length,
        supplierCount: dataset.suppliers.length,
        monthlyProcurementSpendVnd: dataset.kpis.monthlyProcurementSpendVnd,
      },
    });

    return {
      tenantId,
      categoriesUpserted,
      unitsUpserted,
      itemsUpserted,
      kpis: dataset.kpis,
    };
  }
}
