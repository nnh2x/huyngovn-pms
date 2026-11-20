import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PurchaseOrderStatus =
  'draft' | 'pending_approval' | 'approved' | 'issued' | 'cancelled';

export type PurchaseOrderApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected' | 'returned';

export type PurchaseOrderSupplierConfirmationStatus =
  'pending' | 'acknowledged' | 'rejected' | 'change_requested';

@Entity({ name: 'purchase_orders' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventId'])
export class PurchaseOrder {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'supplier_tenant_id', type: 'uuid' })
  supplierTenantId!: string;

  @Column({ name: 'purchase_order_generation_id', type: 'uuid' })
  purchaseOrderGenerationId!: string;

  @Column({ name: 'sourcing_event_id', type: 'uuid' })
  sourcingEventId!: string;

  @Column({ name: 'award_id', type: 'uuid' })
  awardId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: PurchaseOrderStatus;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency!: string;

  @Column({
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({ name: 'delivery_location_id', type: 'uuid', nullable: true })
  deliveryLocationId!: string | null;

  @Column({
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    name: 'budget_committed_at',
    type: timestampColumnType,
    nullable: true,
  })
  budgetCommittedAt!: Date | null;

  @Column({ name: 'approval_instance_id', type: 'uuid', nullable: true })
  approvalInstanceId!: string | null;

  @Column({
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseOrderApprovalStatus;

  @Column({
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({ name: 'issued_version_number', type: 'int', nullable: true })
  issuedVersionNumber!: number | null;

  @Column({ name: 'issued_at', type: timestampColumnType, nullable: true })
  issuedAt!: Date | null;

  @Column({
    name: 'supplier_confirmation_status',
    type: 'varchar',
    length: 32,
    default: 'pending',
  })
  supplierConfirmationStatus!: PurchaseOrderSupplierConfirmationStatus;

  @Column({ name: 'cancelled_at', type: timestampColumnType, nullable: true })
  cancelledAt!: Date | null;

  @Column({
    name: 'cancellation_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  cancellationReason!: string | null;

  @Column({
    name: 'cancel_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  cancelIdempotencyKey!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
