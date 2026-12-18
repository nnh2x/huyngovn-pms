import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_delivery_schedules' })
@Index(['purchaseOrderLineId', 'deliveryLocationId'], { unique: true })
export class PurchaseOrderDeliverySchedule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_line_id', type: 'uuid' })
  purchaseOrderLineId!: string;

  @Column({ name: 'delivery_location_id', type: 'uuid' })
  deliveryLocationId!: string;

  @Column({
    name: 'delivery_location_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  deliveryLocationCode!: string | null;

  @Column({
    name: 'delivery_location_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  deliveryLocationName!: string | null;

  @Column({
    name: 'delivery_address_snapshot',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  deliveryAddressSnapshot!: string | null;

  @Column({
    name: 'scheduled_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  scheduledQuantity!: string;

  @Column({
    name: 'shipping_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  shippingAmount!: string;

  @Column({ name: 'requested_delivery_date', type: 'date', nullable: true })
  requestedDeliveryDate!: string | null;

  @Column({ name: 'delivery_terms', type: 'simple-json', nullable: true })
  deliveryTerms!: Record<string, unknown> | null;

  @Column({
    name: 'received_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  receivedQuantity!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
