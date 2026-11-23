import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoConfirmationActorRole = 'supplier' | 'buyer';
export type PoConfirmationEventType =
  'acknowledge' | 'reject' | 'request_date_change' | 'buyer_response';

@Entity({ name: 'purchase_order_confirmation_events' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['purchaseOrderId', 'createdAt'])
export class PurchaseOrderConfirmationEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của purchase order confirmation event.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu purchase order confirmation event.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Giá trị actor role của purchase order confirmation event.',
    name: 'actor_role',
    type: 'varchar',
    length: 16,
  })
  actorRole!: PoConfirmationActorRole;

  @Column({
    comment: 'Định danh actor user liên quan.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Giá trị event type của purchase order confirmation event.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: PoConfirmationEventType;

  @Column({
    comment: 'Giá trị message của purchase order confirmation event.',
    type: 'text',
    nullable: true,
  })
  message!: string | null;

  @Column({
    comment:
      'Giá trị proposed delivery date của purchase order confirmation event.',
    name: 'proposed_delivery_date',
    type: 'date',
    nullable: true,
  })
  proposedDeliveryDate!: string | null;

  @Column({
    comment: 'Giá trị idempotency key của purchase order confirmation event.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase order confirmation event.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
