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
    comment: 'Định danh duy nhất của bản ghi UnitOfMeasure.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi UnitOfMeasure.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi UnitOfMeasure.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi UnitOfMeasure.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị của trường decimalPrecision trong bản ghi UnitOfMeasure.',
    name: 'decimal_precision',
    type: 'smallint',
    default: 4,
  })
  decimalPrecision!: number;

  @Column({
    comment: 'Giá trị của trường roundingPolicy trong bản ghi UnitOfMeasure.',
    name: 'rounding_policy',
    type: 'varchar',
    length: 16,
    default: 'half_up',
  })
  roundingPolicy!: UomRoundingPolicy;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi UnitOfMeasure.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: UnitOfMeasureStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi UnitOfMeasure.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi UnitOfMeasure gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
