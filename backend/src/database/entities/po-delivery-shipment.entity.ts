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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của po delivery shipment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu po delivery shipment.',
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
    comment: 'Giá trị shipment number của po delivery shipment.',
    name: 'shipment_number',
    type: 'int',
  })
  shipmentNumber!: number;

  @Column({
    comment: 'Trạng thái hiện tại của po delivery shipment.',
    type: 'varchar',
    length: 24,
    default: 'planned',
  })
  status!: PoDeliveryShipmentStatus;

  @Column({
    comment: 'Giá trị carrier của po delivery shipment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  carrier!: string | null;

  @Column({
    comment: 'Giá trị waybill number của po delivery shipment.',
    name: 'waybill_number',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  waybillNumber!: string | null;

  @Column({
    comment: 'Giá trị tracking status của po delivery shipment.',
    name: 'tracking_status',
    type: 'varchar',
    length: 24,
    default: 'not_started',
  })
  trackingStatus!: PoDeliveryTrackingStatus;

  @Column({
    comment: 'Giá trị tracking reference của po delivery shipment.',
    name: 'tracking_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  trackingReference!: string | null;

  @Column({
    comment: 'Giá trị planned ship date của po delivery shipment.',
    name: 'planned_ship_date',
    type: 'date',
    nullable: true,
  })
  plannedShipDate!: string | null;

  @Column({
    comment: 'Giá trị idempotency key của po delivery shipment.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên po delivery shipment.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo po delivery shipment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật po delivery shipment gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
