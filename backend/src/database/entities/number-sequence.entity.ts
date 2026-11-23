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
    comment: 'Định danh duy nhất của number sequence.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu number sequence.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Column({
    comment: 'Giá trị sequence key của number sequence.',
    name: 'sequence_key',
    type: 'varchar',
    length: 64,
  })
  sequenceKey!: string;

  @Column({
    comment: 'Giá trị last value của number sequence.',
    name: 'last_value',
    type: 'integer',
    default: 0,
  })
  lastValue!: number;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật number sequence gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
