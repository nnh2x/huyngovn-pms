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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'varchar', length: 32 })
  code!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'decimal_precision', type: 'smallint', default: 4 })
  decimalPrecision!: number;

  @Column({
    name: 'rounding_policy',
    type: 'varchar',
    length: 16,
    default: 'half_up',
  })
  roundingPolicy!: UomRoundingPolicy;

  @Column({ type: 'varchar', length: 16, default: 'active' })
  status!: UnitOfMeasureStatus;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
