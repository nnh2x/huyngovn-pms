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
  | 'none'
  | 'pending'
  | 'approved'
  | 'rejected';

export type PoAmendmentSupplierStatus = 'none' | 'pending' | 'accepted' | 'rejected';

@Entity({ name: 'po_amendment_requests' })
@Index(['purchaseOrderId', 'amendmentNumber'], { unique: true })
@Index(['tenantId', 'submitIdempotencyKey'], { unique: true })
@Index(['tenantId', 'applyIdempotencyKey'], {
  unique: true,
  where: '"apply_idempotency_key" IS NOT NULL',
})
export class PoAmendmentRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'amendment_number', type: 'int' })
  amendmentNumber!: number;

  @Column({ type: 'varchar', length: 24, default: 'draft' })
  status!: PoAmendmentRequestStatus;

  @Column({ type: 'varchar', length: 512 })
  reason!: string;

  @Column({
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    name: 'baseline_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineTotalAmount!: string;

  @Column({
    name: 'proposed_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedTotalAmount!: string;

  @Column({ name: 'approval_instance_id', type: 'uuid', nullable: true })
  approvalInstanceId!: string | null;

  @Column({
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PoAmendmentApprovalStatus;

  @Column({
    name: 'supplier_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  supplierStatus!: PoAmendmentSupplierStatus;

  @Column({
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    name: 'apply_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  applyIdempotencyKey!: string | null;

  @Column({ name: 'applied_at', type: timestampColumnType, nullable: true })
  appliedAt!: Date | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}