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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'goods_return_id', type: 'uuid' })
  goodsReturnId!: string;

  @Column({ name: 'purchase_order_line_id', type: 'uuid' })
  purchaseOrderLineId!: string;

  @Column({ name: 'goods_receipt_line_id', type: 'uuid' })
  goodsReceiptLineId!: string;

  @Column({
    name: 'quantity_returned',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantityReturned!: string;

  @Column({
    name: 'line_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  lineReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
