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
    comment: 'Định danh duy nhất của bản ghi PoAmendmentEvent.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PoAmendmentEvent.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường poAmendmentRequestId.',
    name: 'po_amendment_request_id',
    type: 'uuid',
  })
  poAmendmentRequestId!: string;

  @Column({
    comment: 'Giá trị của trường eventType trong bản ghi PoAmendmentEvent.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: PoAmendmentEventType;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường actorUserId.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi PoAmendmentEvent.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Giá trị của trường note trong bản ghi PoAmendmentEvent.',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  note!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PoAmendmentEvent.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
