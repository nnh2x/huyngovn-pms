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
    comment: 'Định danh duy nhất của bản ghi PurchaseOrderConfirmationEvent.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseOrderConfirmationEvent.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment:
      'Giá trị của trường actorRole trong bản ghi PurchaseOrderConfirmationEvent.',
    name: 'actor_role',
    type: 'varchar',
    length: 16,
  })
  actorRole!: PoConfirmationActorRole;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường actorUserId.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment:
      'Giá trị của trường eventType trong bản ghi PurchaseOrderConfirmationEvent.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: PoConfirmationEventType;

  @Column({
    comment:
      'Giá trị của trường message trong bản ghi PurchaseOrderConfirmationEvent.',
    type: 'text',
    nullable: true,
  })
  message!: string | null;

  @Column({
    comment:
      'Giá trị của trường proposedDeliveryDate trong bản ghi PurchaseOrderConfirmationEvent.',
    name: 'proposed_delivery_date',
    type: 'date',
    nullable: true,
  })
  proposedDeliveryDate!: string | null;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi PurchaseOrderConfirmationEvent.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseOrderConfirmationEvent.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
