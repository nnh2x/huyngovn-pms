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
    comment: 'Định danh duy nhất của goods return.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu goods return.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Định danh goods receipt liên quan.',
    name: 'goods_receipt_id',
    type: 'uuid',
  })
  goodsReceiptId!: string;

  @Column({
    comment: 'Giá trị document number của goods return.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của goods return.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: GoodsReturnStatus;

  @Column({
    comment: 'Giá trị supplier response status của goods return.',
    name: 'supplier_response_status',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  supplierResponseStatus!: GoodsReturnSupplierResponseStatus;

  @Column({
    comment: 'Giá trị reason của goods return.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reason!: string | null;

  @Column({
    comment: 'Giá trị credit note reference của goods return.',
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    comment: 'Giá trị replacement reference của goods return.',
    name: 'replacement_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  replacementReference!: string | null;

  @Column({
    comment: 'Giá trị create idempotency key của goods return.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment: 'Giá trị submit idempotency key của goods return.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác submitted trên goods return.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên goods return.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo goods return.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật goods return gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
