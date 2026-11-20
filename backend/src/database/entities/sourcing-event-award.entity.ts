import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventAwardStatus = 'draft' | 'approved';

@Entity({ name: 'sourcing_event_awards' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventId'], { unique: true })
export class SourcingEventAward {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sourcing_event_id', type: 'uuid' })
  sourcingEventId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: SourcingEventAwardStatus;

  @Column({
    name: 'total_awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAwardedAmount!: string;

  @Column({
    name: 'approve_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  approveIdempotencyKey!: string | null;

  @Column({ name: 'approved_at', type: timestampColumnType, nullable: true })
  approvedAt!: Date | null;

  @Column({ name: 'approved_by_user_id', type: 'uuid', nullable: true })
  approvedByUserId!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
