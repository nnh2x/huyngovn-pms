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
  'pending' | 'accepted' | 'rejected';

@Entity({ name: 'goods_returns' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'createIdempotencyKey'], { unique: true })
@Index(['tenantId', 'submitIdempotencyKey'], { unique: true })
export class GoodsReturn {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi GoodsReturn.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi GoodsReturn.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường goodsReceiptId.',
    name: 'goods_receipt_id',
    type: 'uuid',
  })
  goodsReceiptId!: string;

  @Column({
    comment: 'Giá trị của trường documentNumber trong bản ghi GoodsReturn.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi GoodsReturn.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: GoodsReturnStatus;

  @Column({
    comment:
      'Giá trị của trường supplierResponseStatus trong bản ghi GoodsReturn.',
    name: 'supplier_response_status',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  supplierResponseStatus!: GoodsReturnSupplierResponseStatus;

  @Column({
    comment: 'Giá trị của trường reason trong bản ghi GoodsReturn.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reason!: string | null;

  @Column({
    comment:
      'Giá trị của trường creditNoteReference trong bản ghi GoodsReturn.',
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    comment:
      'Giá trị của trường replacementReference trong bản ghi GoodsReturn.',
    name: 'replacement_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  replacementReference!: string | null;

  @Column({
    comment:
      'Giá trị của trường createIdempotencyKey trong bản ghi GoodsReturn.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment:
      'Giá trị của trường submitIdempotencyKey trong bản ghi GoodsReturn.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường submittedAt.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi GoodsReturn.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi GoodsReturn gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
