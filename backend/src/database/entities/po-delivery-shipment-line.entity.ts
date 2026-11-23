import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'po_delivery_shipment_lines' })
@Index(['shipmentId', 'purchaseOrderLineId'], { unique: true })
export class PoDeliveryShipmentLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi PoDeliveryShipmentLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PoDeliveryShipmentLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường shipmentId.',
    name: 'shipment_id',
    type: 'uuid',
  })
  shipmentId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderLineId.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment:
      'Giá trị của trường quantity trong bản ghi PoDeliveryShipmentLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantity!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PoDeliveryShipmentLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
