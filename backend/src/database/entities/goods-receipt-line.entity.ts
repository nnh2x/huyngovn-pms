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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'goods_receipt_id', type: 'uuid' })
  goodsReceiptId!: string;

  @Column({ name: 'purchase_order_line_id', type: 'uuid' })
  purchaseOrderLineId!: string;

  @Column({
    name: 'quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityAccepted!: string;

  @Column({
    name: 'quantity_rejected',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  quantityRejected!: string;

  @Column({
    name: 'rejection_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  rejectionReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
