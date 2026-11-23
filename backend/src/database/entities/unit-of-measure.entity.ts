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
    comment: 'Định danh duy nhất của unit of measure.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu unit of measure.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị code của unit of measure.',
    type: 'varchar',
    length: 32,
  })
  code!: string;

  @Column({
    comment: 'Giá trị name của unit of measure.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị decimal precision của unit of measure.',
    name: 'decimal_precision',
    type: 'smallint',
    default: 4,
  })
  decimalPrecision!: number;

  @Column({
    comment: 'Giá trị rounding policy của unit of measure.',
    name: 'rounding_policy',
    type: 'varchar',
    length: 16,
    default: 'half_up',
  })
  roundingPolicy!: UomRoundingPolicy;

  @Column({
    comment: 'Trạng thái hiện tại của unit of measure.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: UnitOfMeasureStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo unit of measure.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật unit of measure gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
