import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'goods_receipt_lines' })
@Index(['goodsReceiptId', 'purchaseOrderLineId'], { unique: true })
export class GoodsReceiptLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dòng phiếu nhập hàng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của dòng phiếu nhập hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh phiếu nhập hàng của dòng phiếu nhập hàng.',
    name: 'goods_receipt_id',
    type: 'uuid',
  })
  goodsReceiptId!: string;

  @Column({
    comment: 'Định danh dòng đơn mua hàng của dòng phiếu nhập hàng.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Số lượng thực tế được chấp nhận sau khi kiểm nhận hàng.',
    name: 'quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityAccepted!: string;

  @Column({
    comment: 'Số lượng bị từ chối sau khi kiểm nhận hàng.',
    name: 'quantity_rejected',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityRejected!: string;

  @Column({
    comment: 'Lý do bản ghi hoặc hàng nhận bị từ chối.',
    name: 'rejection_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  rejectionReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng phiếu nhập hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
