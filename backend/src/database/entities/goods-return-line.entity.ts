import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'goods_return_lines' })
@Index(['goodsReturnId', 'purchaseOrderLineId'], { unique: true })
export class GoodsReturnLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của goods return line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu goods return line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh goods return liên quan.',
    name: 'goods_return_id',
    type: 'uuid',
  })
  goodsReturnId!: string;

  @Column({
    comment: 'Định danh purchase order line liên quan.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Định danh goods receipt line liên quan.',
    name: 'goods_receipt_line_id',
    type: 'uuid',
  })
  goodsReceiptLineId!: string;

  @Column({
    comment: 'Giá trị quantity returned của goods return line.',
    name: 'quantity_returned',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantityReturned!: string;

  @Column({
    comment: 'Giá trị line reason của goods return line.',
    name: 'line_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  lineReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo goods return line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
