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
    comment: 'Định danh duy nhất của po delivery shipment line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu po delivery shipment line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh shipment liên quan.',
    name: 'shipment_id',
    type: 'uuid',
  })
  shipmentId!: string;

  @Column({
    comment: 'Định danh purchase order line liên quan.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị quantity của po delivery shipment line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantity!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo po delivery shipment line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
