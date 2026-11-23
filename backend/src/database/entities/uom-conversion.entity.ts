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
    comment: 'Định danh duy nhất của uom conversion.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu uom conversion.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh from uom liên quan.',
    name: 'from_uom_id',
    type: 'uuid',
  })
  fromUomId!: string;

  @Column({
    comment: 'Định danh to uom liên quan.',
    name: 'to_uom_id',
    type: 'uuid',
  })
  toUomId!: string;

  @Column({
    comment: 'Giá trị factor của uom conversion.',
    type: 'decimal',
    precision: 20,
    scale: 10,
  })
  factor!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo uom conversion.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật uom conversion gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
