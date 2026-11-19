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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'from_uom_id', type: 'uuid' })
  fromUomId!: string;

  @Column({ name: 'to_uom_id', type: 'uuid' })
  toUomId!: string;

  @Column({ type: 'decimal', precision: 20, scale: 10 })
  factor!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
