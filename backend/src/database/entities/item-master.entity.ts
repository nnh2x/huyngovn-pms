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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của item master.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu item master.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị item code của item master.',
    name: 'item_code',
    type: 'varchar',
    length: 64,
  })
  itemCode!: string;

  @Column({
    comment: 'Giá trị name của item master.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị item type của item master.',
    name: 'item_type',
    type: 'varchar',
    length: 16,
    default: 'goods',
  })
  itemType!: ItemMasterType;

  @Column({
    comment: 'Định danh category liên quan.',
    name: 'category_id',
    type: 'uuid',
    nullable: true,
  })
  categoryId!: string | null;

  @Column({
    comment: 'Giá trị default uom code của item master.',
    name: 'default_uom_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  defaultUomCode!: string | null;

  @Column({
    comment: 'Giá trị technical specs của item master.',
    name: 'technical_specs',
    type: 'simple-json',
    nullable: true,
  })
  technicalSpecs!: Record<string, unknown> | null;

  @Column({
    comment: 'Giá trị default tax rate của item master.',
    name: 'default_tax_rate',
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  defaultTaxRate!: string | null;

  @Column({
    comment: 'Giá trị non catalog request của item master.',
    name: 'non_catalog_request',
    type: 'boolean',
    default: false,
  })
  nonCatalogRequest!: boolean;

  @Column({
    comment: 'Trạng thái hiện tại của item master.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ItemMasterStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo item master.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật item master gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
