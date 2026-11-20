import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type GoodsReceiptStatus = 'draft' | 'posted' | 'cancelled';

@Entity({ name: 'goods_receipts' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'postIdempotencyKey'], { unique: true })
export class GoodsReceipt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'delivery_shipment_id', type: 'uuid', nullable: true })
  deliveryShipmentId!: string | null;

  @Column({ name: 'delivery_location_id', type: 'uuid' })
  deliveryLocationId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: GoodsReceiptStatus;

  @Column({
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  createIdempotencyKey!: string | null;

  @Column({
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({ name: 'posted_at', type: timestampColumnType, nullable: true })
  postedAt!: Date | null;

  @Column({ name: 'posted_by_user_id', type: 'uuid', nullable: true })
  postedByUserId!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
