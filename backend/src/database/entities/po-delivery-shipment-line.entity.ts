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
    comment: 'Định danh duy nhất của dòng hàng trong chuyến giao.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của dòng hàng trong chuyến giao.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh chuyến giao hàng của dòng hàng trong chuyến giao.',
    name: 'shipment_id',
    type: 'uuid',
  })
  shipmentId!: string;

  @Column({
    comment: 'Định danh dòng đơn mua hàng của dòng hàng trong chuyến giao.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Số lượng hàng hóa hoặc dịch vụ của dòng chứng từ.',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantity!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng hàng trong chuyến giao.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
