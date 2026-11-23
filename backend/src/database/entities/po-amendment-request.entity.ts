import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoAmendmentRequestStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'pending_supplier'
  | 'applied'
  | 'cancelled';

export type PoAmendmentApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected';

export type PoAmendmentSupplierStatus =
  'none' | 'pending' | 'accepted' | 'rejected';

@Entity({ name: 'po_amendment_requests' })
@Index(['purchaseOrderId', 'amendmentNumber'], { unique: true })
@Index(['tenantId', 'submitIdempotencyKey'], { unique: true })
@Index(['tenantId', 'applyIdempotencyKey'], {
  unique: true,
  where: '"apply_idempotency_key" IS NOT NULL',
})
export class PoAmendmentRequest {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi PoAmendmentRequest.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PoAmendmentRequest.',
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
      'Giá trị của trường amendmentNumber trong bản ghi PoAmendmentRequest.',
    name: 'amendment_number',
    type: 'int',
  })
  amendmentNumber!: number;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi PoAmendmentRequest.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: PoAmendmentRequestStatus;

  @Column({
    comment: 'Giá trị của trường reason trong bản ghi PoAmendmentRequest.',
    type: 'varchar',
    length: 512,
  })
  reason!: string;

  @Column({
    comment:
      'Giá trị của trường paymentTerms trong bản ghi PoAmendmentRequest.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment:
      'Giá trị của trường baselineTotalAmount trong bản ghi PoAmendmentRequest.',
    name: 'baseline_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineTotalAmount!: string;

  @Column({
    comment:
      'Giá trị của trường proposedTotalAmount trong bản ghi PoAmendmentRequest.',
    name: 'proposed_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedTotalAmount!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường approvalInstanceId.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment:
      'Giá trị của trường approvalStatus trong bản ghi PoAmendmentRequest.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PoAmendmentApprovalStatus;

  @Column({
    comment:
      'Giá trị của trường supplierStatus trong bản ghi PoAmendmentRequest.',
    name: 'supplier_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  supplierStatus!: PoAmendmentSupplierStatus;

  @Column({
    comment:
      'Giá trị của trường submitIdempotencyKey trong bản ghi PoAmendmentRequest.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Giá trị của trường applyIdempotencyKey trong bản ghi PoAmendmentRequest.',
    name: 'apply_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  applyIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường appliedAt.',
    name: 'applied_at',
    type: timestampColumnType,
    nullable: true,
  })
  appliedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PoAmendmentRequest.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PoAmendmentRequest gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
