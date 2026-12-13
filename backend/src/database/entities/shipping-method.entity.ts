import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type ShippingMethodStatus = 'active' | 'inactive';

@Entity({ name: 'shipping_methods' })
@Index(['tenantId', 'code'], { unique: true })
export class ShippingMethod {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phương thức vận chuyển.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã phương thức vận chuyển, duy nhất trong tenant.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Tên phương thức vận chuyển.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Mô tả bổ sung về phương thức vận chuyển.',
    type: 'text',
    nullable: true,
  })
  description!: string | null;

  @Column({
    comment: 'Thứ tự hiển thị trong danh mục.',
    name: 'sort_order',
    type: 'int',
    default: 0,
  })
  sortOrder!: number;

  @Column({
    comment: 'Trạng thái sử dụng: active hoặc inactive.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ShippingMethodStatus;

  @Column({
    comment: 'Người dùng tạo bản ghi.',
    name: 'created_by',
    type: 'uuid',
    nullable: true,
  })
  createdBy!: string | null;

  @Column({
    comment: 'Người dùng cập nhật bản ghi gần nhất.',
    name: 'updated_by',
    type: 'uuid',
    nullable: true,
  })
  updatedBy!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
