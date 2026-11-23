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
    comment: 'Định danh duy nhất của bản ghi GoodsReceiptLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi GoodsReceiptLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường goodsReceiptId.',
    name: 'goods_receipt_id',
    type: 'uuid',
  })
  goodsReceiptId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderLineId.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment:
      'Giá trị của trường quantityAccepted trong bản ghi GoodsReceiptLine.',
    name: 'quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityAccepted!: string;

  @Column({
    comment:
      'Giá trị của trường quantityRejected trong bản ghi GoodsReceiptLine.',
    name: 'quantity_rejected',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityRejected!: string;

  @Column({
    comment:
      'Giá trị của trường rejectionReason trong bản ghi GoodsReceiptLine.',
    name: 'rejection_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  rejectionReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi GoodsReceiptLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
