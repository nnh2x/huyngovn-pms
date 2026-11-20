import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoAmendmentEventType =
  | 'submitted'
  | 'supplier_accept'
  | 'supplier_reject'
  | 'applied';

@Entity({ name: 'po_amendment_events' })
@Index(['idempotencyKey'], { unique: true })
export class PoAmendmentEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'po_amendment_request_id', type: 'uuid' })
  poAmendmentRequestId!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 32 })
  eventType!: PoAmendmentEventType;

  @Column({ name: 'actor_user_id', type: 'uuid' })
  actorUserId!: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @Column({ type: 'varchar', length: 512, nullable: true })
  note!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}