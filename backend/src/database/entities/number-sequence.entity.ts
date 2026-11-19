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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null;

  @Column({ name: 'sequence_key', type: 'varchar', length: 64 })
  sequenceKey!: string;

  @Column({ name: 'last_value', type: 'integer', default: 0 })
  lastValue!: number;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
