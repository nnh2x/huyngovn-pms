import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type ItemMasterType = 'goods' | 'service';
export type ItemMasterStatus = 'active' | 'inactive';

@Entity({ name: 'item_masters' })
@Index(['tenantId', 'itemCode'], { unique: true })
export class ItemMaster {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'item_code', type: 'varchar', length: 64 })
  itemCode!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'item_type', type: 'varchar', length: 16, default: 'goods' })
  itemType!: ItemMasterType;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId!: string | null;

  @Column({
    name: 'default_uom_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  defaultUomCode!: string | null;

  @Column({ name: 'technical_specs', type: 'simple-json', nullable: true })
  technicalSpecs!: Record<string, unknown> | null;

  @Column({
    name: 'default_tax_rate',
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  defaultTaxRate!: string | null;

  @Column({ name: 'non_catalog_request', type: 'boolean', default: false })
  nonCatalogRequest!: boolean;

  @Column({ type: 'varchar', length: 16, default: 'active' })
  status!: ItemMasterStatus;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
