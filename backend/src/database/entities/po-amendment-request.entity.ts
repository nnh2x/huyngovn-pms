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
    comment: 'Định danh duy nhất của po amendment request.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu po amendment request.',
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
    comment: 'Giá trị amendment number của po amendment request.',
    name: 'amendment_number',
    type: 'int',
  })
  amendmentNumber!: number;

  @Column({
    comment: 'Trạng thái hiện tại của po amendment request.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: PoAmendmentRequestStatus;

  @Column({
    comment: 'Giá trị reason của po amendment request.',
    type: 'varchar',
    length: 512,
  })
  reason!: string;

  @Column({
    comment: 'Giá trị payment terms của po amendment request.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Giá trị baseline total amount của po amendment request.',
    name: 'baseline_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineTotalAmount!: string;

  @Column({
    comment: 'Giá trị proposed total amount của po amendment request.',
    name: 'proposed_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedTotalAmount!: string;

  @Column({
    comment: 'Định danh approval instance liên quan.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment: 'Giá trị approval status của po amendment request.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PoAmendmentApprovalStatus;

  @Column({
    comment: 'Giá trị supplier status của po amendment request.',
    name: 'supplier_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  supplierStatus!: PoAmendmentSupplierStatus;

  @Column({
    comment: 'Giá trị submit idempotency key của po amendment request.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Giá trị apply idempotency key của po amendment request.',
    name: 'apply_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  applyIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác applied trên po amendment request.',
    name: 'applied_at',
    type: timestampColumnType,
    nullable: true,
  })
  appliedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên po amendment request.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo po amendment request.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật po amendment request gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
