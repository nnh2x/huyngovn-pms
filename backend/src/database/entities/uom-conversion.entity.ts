import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'uom_conversions' })
@Index(['tenantId', 'fromUomId', 'toUomId'], { unique: true })
export class UomConversion {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của quy đổi đơn vị tính.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của quy đổi đơn vị tính.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn vị tính nguồn của quy đổi đơn vị tính.',
    name: 'from_uom_id',
    type: 'uuid',
  })
  fromUomId!: string;

  @Column({
    comment: 'Định danh đơn vị tính đích của quy đổi đơn vị tính.',
    name: 'to_uom_id',
    type: 'uuid',
  })
  toUomId!: string;

  @Column({
    comment: 'Hệ số nhân dùng để quy đổi từ đơn vị nguồn sang đơn vị đích.',
    type: 'decimal',
    precision: 20,
    scale: 10,
  })
  factor!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo quy đổi đơn vị tính.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật quy đổi đơn vị tính gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
