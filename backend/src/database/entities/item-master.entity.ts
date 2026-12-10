import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { ItemMasterCategory } from './item-master-category.entity';

export type ItemMasterType = 'goods' | 'service';
export type ItemMasterStatus = 'active' | 'inactive';

@Entity({ name: 'item_masters' })
@Index(['tenantId', 'itemCode'], { unique: true })
export class ItemMaster {
  @OneToMany(() => ItemMasterCategory, (row) => row.item)
  categoryRows!: ItemMasterCategory[];
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của hàng hóa trong danh mục chuẩn.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của hàng hóa trong danh mục chuẩn.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã hàng hóa duy nhất trong danh mục chuẩn.',
    name: 'item_code',
    type: 'varchar',
    length: 64,
  })
  itemCode!: string;

  @Column({
    comment: 'Tên hiển thị của bản ghi.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Loại hàng hóa hoặc dịch vụ được quản lý.',
    name: 'item_type',
    type: 'varchar',
    length: 16,
    default: 'goods',
  })
  itemType!: ItemMasterType;

  @Column({
    comment: 'Định danh danh mục hàng hóa của hàng hóa trong danh mục chuẩn.',
    name: 'category_id',
    type: 'uuid',
    nullable: true,
  })
  categoryId!: string | null;

  categoryIds?: string[];

  @Column({
    comment: 'Mã đơn vị tính mặc định của hàng hóa.',
    name: 'default_uom_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  defaultUomCode!: string | null;

  @Column({
    comment: 'Thông số kỹ thuật yêu cầu đối với hàng hóa.',
    name: 'technical_specs',
    type: 'simple-json',
    nullable: true,
  })
  technicalSpecs!: Record<string, unknown> | null;

  @Column({
    comment: 'Thuế suất mặc định áp dụng cho hàng hóa.',
    name: 'default_tax_rate',
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  defaultTaxRate!: string | null;

  @Column({
    comment: 'Cho biết hàng hóa được tạo từ yêu cầu ngoài danh mục chuẩn.',
    name: 'non_catalog_request',
    type: 'boolean',
    default: false,
  })
  nonCatalogRequest!: boolean;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của hàng hóa trong danh mục chuẩn.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ItemMasterStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo hàng hóa trong danh mục chuẩn.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật hàng hóa trong danh mục chuẩn gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
