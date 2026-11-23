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
    comment: 'Định danh duy nhất của bản ghi ItemMaster.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ItemMaster.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường itemCode trong bản ghi ItemMaster.',
    name: 'item_code',
    type: 'varchar',
    length: 64,
  })
  itemCode!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi ItemMaster.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị của trường itemType trong bản ghi ItemMaster.',
    name: 'item_type',
    type: 'varchar',
    length: 16,
    default: 'goods',
  })
  itemType!: ItemMasterType;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường categoryId.',
    name: 'category_id',
    type: 'uuid',
    nullable: true,
  })
  categoryId!: string | null;

  @Column({
    comment: 'Giá trị của trường defaultUomCode trong bản ghi ItemMaster.',
    name: 'default_uom_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  defaultUomCode!: string | null;

  @Column({
    comment: 'Giá trị của trường technicalSpecs trong bản ghi ItemMaster.',
    name: 'technical_specs',
    type: 'simple-json',
    nullable: true,
  })
  technicalSpecs!: Record<string, unknown> | null;

  @Column({
    comment: 'Giá trị của trường defaultTaxRate trong bản ghi ItemMaster.',
    name: 'default_tax_rate',
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  defaultTaxRate!: string | null;

  @Column({
    comment: 'Giá trị của trường nonCatalogRequest trong bản ghi ItemMaster.',
    name: 'non_catalog_request',
    type: 'boolean',
    default: false,
  })
  nonCatalogRequest!: boolean;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi ItemMaster.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ItemMasterStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ItemMaster.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ItemMaster gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
