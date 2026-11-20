import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventType = 'rfq' | 'rfp';

export type SourcingEventStatus = 'draft' | 'cancelled';

@Entity({ name: 'sourcing_events' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class SourcingEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 8 })
  eventType!: SourcingEventType;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: SourcingEventStatus;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ name: 'response_deadline', type: timestampColumnType })
  responseDeadline!: Date;

  @Column({
    name: 'quotations_opened_at',
    type: timestampColumnType,
    nullable: true,
  })
  quotationsOpenedAt!: Date | null;

  @Column({ name: 'sourcing_criteria', type: 'text', nullable: true })
  sourcingCriteria!: string | null;

  @Column({ name: 'evaluation_criteria', type: 'text', nullable: true })
  evaluationCriteria!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
