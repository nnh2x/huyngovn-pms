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
    comment: 'Định danh duy nhất của bản ghi UomConversion.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi UomConversion.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường fromUomId.',
    name: 'from_uom_id',
    type: 'uuid',
  })
  fromUomId!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường toUomId.',
    name: 'to_uom_id',
    type: 'uuid',
  })
  toUomId!: string;

  @Column({
    comment: 'Giá trị của trường factor trong bản ghi UomConversion.',
    type: 'decimal',
    precision: 20,
    scale: 10,
  })
  factor!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi UomConversion.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi UomConversion gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
