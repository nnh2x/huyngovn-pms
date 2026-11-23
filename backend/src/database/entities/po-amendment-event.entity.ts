import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoAmendmentEventType =
  'submitted' | 'supplier_accept' | 'supplier_reject' | 'applied';

@Entity({ name: 'po_amendment_events' })
@Index(['idempotencyKey'], { unique: true })
export class PoAmendmentEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của po amendment event.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu po amendment event.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh po amendment request liên quan.',
    name: 'po_amendment_request_id',
    type: 'uuid',
  })
  poAmendmentRequestId!: string;

  @Column({
    comment: 'Giá trị event type của po amendment event.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: PoAmendmentEventType;

  @Column({
    comment: 'Định danh actor user liên quan.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Giá trị idempotency key của po amendment event.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Giá trị note của po amendment event.',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  note!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo po amendment event.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
