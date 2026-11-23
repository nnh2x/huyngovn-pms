import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'number_sequences' })
@Index(['tenantId', 'sequenceKey'], { unique: true })
export class NumberSequence {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi NumberSequence.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi NumberSequence.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Column({
    comment: 'Giá trị của trường sequenceKey trong bản ghi NumberSequence.',
    name: 'sequence_key',
    type: 'varchar',
    length: 64,
  })
  sequenceKey!: string;

  @Column({
    comment: 'Giá trị của trường lastValue trong bản ghi NumberSequence.',
    name: 'last_value',
    type: 'integer',
    default: 0,
  })
  lastValue!: number;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi NumberSequence gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
