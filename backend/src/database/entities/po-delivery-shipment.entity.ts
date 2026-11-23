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
    comment: 'Định danh duy nhất của bản ghi PoDeliveryShipment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PoDeliveryShipment.',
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
      'Giá trị của trường shipmentNumber trong bản ghi PoDeliveryShipment.',
    name: 'shipment_number',
    type: 'int',
  })
  shipmentNumber!: number;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi PoDeliveryShipment.',
    type: 'varchar',
    length: 24,
    default: 'planned',
  })
  status!: PoDeliveryShipmentStatus;

  @Column({
    comment: 'Giá trị của trường carrier trong bản ghi PoDeliveryShipment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  carrier!: string | null;

  @Column({
    comment:
      'Giá trị của trường waybillNumber trong bản ghi PoDeliveryShipment.',
    name: 'waybill_number',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  waybillNumber!: string | null;

  @Column({
    comment:
      'Giá trị của trường trackingStatus trong bản ghi PoDeliveryShipment.',
    name: 'tracking_status',
    type: 'varchar',
    length: 24,
    default: 'not_started',
  })
  trackingStatus!: PoDeliveryTrackingStatus;

  @Column({
    comment:
      'Giá trị của trường trackingReference trong bản ghi PoDeliveryShipment.',
    name: 'tracking_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  trackingReference!: string | null;

  @Column({
    comment:
      'Giá trị của trường plannedShipDate trong bản ghi PoDeliveryShipment.',
    name: 'planned_ship_date',
    type: 'date',
    nullable: true,
  })
  plannedShipDate!: string | null;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi PoDeliveryShipment.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PoDeliveryShipment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PoDeliveryShipment gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
