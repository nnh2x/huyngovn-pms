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
    comment: 'Định danh duy nhất của goods receipt line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu goods receipt line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh goods receipt liên quan.',
    name: 'goods_receipt_id',
    type: 'uuid',
  })
  goodsReceiptId!: string;

  @Column({
    comment: 'Định danh purchase order line liên quan.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị quantity accepted của goods receipt line.',
    name: 'quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityAccepted!: string;

  @Column({
    comment: 'Giá trị quantity rejected của goods receipt line.',
    name: 'quantity_rejected',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityRejected!: string;

  @Column({
    comment: 'Giá trị rejection reason của goods receipt line.',
    name: 'rejection_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  rejectionReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo goods receipt line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
