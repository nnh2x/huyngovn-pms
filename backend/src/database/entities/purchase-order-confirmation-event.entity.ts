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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'actor_role', type: 'varchar', length: 16 })
  actorRole!: PoConfirmationActorRole;

  @Column({ name: 'actor_user_id', type: 'uuid' })
  actorUserId!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 32 })
  eventType!: PoConfirmationEventType;

  @Column({ type: 'text', nullable: true })
  message!: string | null;

  @Column({ name: 'proposed_delivery_date', type: 'date', nullable: true })
  proposedDeliveryDate!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
