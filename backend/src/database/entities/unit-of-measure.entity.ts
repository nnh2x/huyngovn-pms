import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type UnitOfMeasureStatus = 'active' | 'inactive';
export type UomRoundingPolicy = 'half_up' | 'down' | 'up';

@Entity({ name: 'units_of_measure' })
@Index(['tenantId', 'code'], { unique: true })
export class UnitOfMeasure {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của đơn vị tính.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của đơn vị tính.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã nghiệp vụ duy nhất dùng để nhận diện bản ghi.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Tên hiển thị của bản ghi.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment:
      'Số chữ số thập phân được phép khi nhập số lượng theo đơn vị tính.',
    name: 'decimal_precision',
    type: 'smallint',
    default: 4,
  })
  decimalPrecision!: number;

  @Column({
    comment: 'Quy tắc làm tròn số lượng khi quy đổi đơn vị tính.',
    name: 'rounding_policy',
    type: 'varchar',
    length: 16,
    default: 'half_up',
  })
  roundingPolicy!: UomRoundingPolicy;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của đơn vị tính.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: UnitOfMeasureStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo đơn vị tính.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật đơn vị tính gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
