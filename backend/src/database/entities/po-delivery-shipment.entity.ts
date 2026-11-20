import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoDeliveryShipmentStatus =
  'planned' | 'in_transit' | 'delivered' | 'cancelled';

export type PoDeliveryTrackingStatus =
  'not_started' | 'picked_up' | 'in_transit' | 'delivered' | 'exception';

@Entity({ name: 'po_delivery_shipments' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['purchaseOrderId', 'shipmentNumber'], { unique: true })
export class PoDeliveryShipment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'shipment_number', type: 'int' })
  shipmentNumber!: number;

  @Column({ type: 'varchar', length: 24, default: 'planned' })
  status!: PoDeliveryShipmentStatus;

  @Column({ type: 'varchar', length: 128, nullable: true })
  carrier!: string | null;

  @Column({
    name: 'waybill_number',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  waybillNumber!: string | null;

  @Column({
    name: 'tracking_status',
    type: 'varchar',
    length: 24,
    default: 'not_started',
  })
  trackingStatus!: PoDeliveryTrackingStatus;

  @Column({
    name: 'tracking_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  trackingReference!: string | null;

  @Column({ name: 'planned_ship_date', type: 'date', nullable: true })
  plannedShipDate!: string | null;

  @Column({
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
