import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type GoodsReturnStatus = 'draft' | 'submitted' | 'cancelled';

export type GoodsReturnSupplierResponseStatus =
  | 'pending'
  | 'accepted'
  | 'rejected';

@Entity({ name: 'goods_returns' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'createIdempotencyKey'], { unique: true })
@Index(['tenantId', 'submitIdempotencyKey'], { unique: true })
export class GoodsReturn {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'goods_receipt_id', type: 'uuid' })
  goodsReceiptId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: GoodsReturnStatus;

  @Column({
    name: 'supplier_response_status',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  supplierResponseStatus!: GoodsReturnSupplierResponseStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason!: string | null;

  @Column({
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    name: 'replacement_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  replacementReference!: string | null;

  @Column({
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({ name: 'submitted_at', type: timestampColumnType, nullable: true })
  submittedAt!: Date | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}