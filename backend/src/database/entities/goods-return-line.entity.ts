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
    comment: 'Định danh duy nhất của dòng trả hàng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của dòng trả hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh phiếu trả hàng của dòng trả hàng.',
    name: 'goods_return_id',
    type: 'uuid',
  })
  goodsReturnId!: string;

  @Column({
    comment: 'Định danh dòng đơn mua hàng của dòng trả hàng.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Định danh dòng phiếu nhập hàng của dòng trả hàng.',
    name: 'goods_receipt_line_id',
    type: 'uuid',
  })
  goodsReceiptLineId!: string;

  @Column({
    comment: 'Số lượng hàng thực tế được yêu cầu trả lại nhà cung cấp.',
    name: 'quantity_returned',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantityReturned!: string;

  @Column({
    comment: 'Lý do trả hàng áp dụng cho dòng hàng.',
    name: 'line_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  lineReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng trả hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
