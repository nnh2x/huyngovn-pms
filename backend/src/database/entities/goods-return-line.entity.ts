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
    comment: 'Định danh duy nhất của bản ghi GoodsReturnLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi GoodsReturnLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường goodsReturnId.',
    name: 'goods_return_id',
    type: 'uuid',
  })
  goodsReturnId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderLineId.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường goodsReceiptLineId.',
    name: 'goods_receipt_line_id',
    type: 'uuid',
  })
  goodsReceiptLineId!: string;

  @Column({
    comment:
      'Giá trị của trường quantityReturned trong bản ghi GoodsReturnLine.',
    name: 'quantity_returned',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantityReturned!: string;

  @Column({
    comment: 'Giá trị của trường lineReason trong bản ghi GoodsReturnLine.',
    name: 'line_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  lineReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi GoodsReturnLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
