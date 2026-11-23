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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của purchase order.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu purchase order.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier tenant liên quan.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh purchase order generation liên quan.',
    name: 'purchase_order_generation_id',
    type: 'uuid',
  })
  purchaseOrderGenerationId!: string;

  @Column({
    comment: 'Định danh sourcing event liên quan.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Định danh award liên quan.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment: 'Giá trị document number của purchase order.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của purchase order.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: PurchaseOrderStatus;

  @Column({
    comment: 'Giá trị currency của purchase order.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Giá trị total amount của purchase order.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment: 'Định danh delivery location liên quan.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment: 'Giá trị payment terms của purchase order.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác budget committed trên purchase order.',
    name: 'budget_committed_at',
    type: timestampColumnType,
    nullable: true,
  })
  budgetCommittedAt!: Date | null;

  @Column({
    comment: 'Định danh approval instance liên quan.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment: 'Giá trị approval status của purchase order.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseOrderApprovalStatus;

  @Column({
    comment: 'Giá trị submit idempotency key của purchase order.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Cho biết purchase order có ở trạng thái sued version number hay không.',
    name: 'issued_version_number',
    type: 'int',
    nullable: true,
  })
  issuedVersionNumber!: number | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác issued trên purchase order.',
    name: 'issued_at',
    type: timestampColumnType,
    nullable: true,
  })
  issuedAt!: Date | null;

  @Column({
    comment: 'Giá trị supplier confirmation status của purchase order.',
    name: 'supplier_confirmation_status',
    type: 'varchar',
    length: 32,
    default: 'pending',
  })
  supplierConfirmationStatus!: PurchaseOrderSupplierConfirmationStatus;

  @Column({
    comment: 'Thời điểm diễn ra thao tác cancelled trên purchase order.',
    name: 'cancelled_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancelledAt!: Date | null;

  @Column({
    comment: 'Giá trị cancellation reason của purchase order.',
    name: 'cancellation_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  cancellationReason!: string | null;

  @Column({
    comment: 'Giá trị cancel idempotency key của purchase order.',
    name: 'cancel_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  cancelIdempotencyKey!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên purchase order.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase order.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật purchase order gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
