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
    comment: 'Định danh duy nhất của chuyến giao hàng của đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của chuyến giao hàng của đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của chuyến giao hàng của đơn mua hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Số chuyến giao hàng do hệ thống hoặc nhà cung cấp cấp.',
    name: 'shipment_number',
    type: 'int',
  })
  shipmentNumber!: number;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của chuyến giao hàng của đơn mua hàng.',
    type: 'varchar',
    length: 24,
    default: 'planned',
  })
  status!: PoDeliveryShipmentStatus;

  @Column({
    comment: 'Đơn vị vận chuyển phụ trách chuyến giao hàng.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  carrier!: string | null;

  @Column({
    comment: 'Số vận đơn của chuyến giao hàng.',
    name: 'waybill_number',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  waybillNumber!: string | null;

  @Column({
    comment: 'Trạng thái vận chuyển hiện tại của chuyến giao hàng.',
    name: 'tracking_status',
    type: 'varchar',
    length: 24,
    default: 'not_started',
  })
  trackingStatus!: PoDeliveryTrackingStatus;

  @Column({
    comment: 'Mã vận đơn hoặc mã theo dõi do đơn vị vận chuyển cấp.',
    name: 'tracking_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  trackingReference!: string | null;

  @Column({
    comment: 'Ngày dự kiến nhà cung cấp gửi hàng.',
    name: 'planned_ship_date',
    type: 'date',
    nullable: true,
  })
  plannedShipDate!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên chuyến giao hàng của đơn mua hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo chuyến giao hàng của đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật chuyến giao hàng của đơn mua hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
