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
    comment: 'Định danh duy nhất của bản ghi PurchaseOrder.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseOrder.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierTenantId.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderGenerationId.',
    name: 'purchase_order_generation_id',
    type: 'uuid',
  })
  purchaseOrderGenerationId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventId.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường awardId.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment: 'Giá trị của trường documentNumber trong bản ghi PurchaseOrder.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi PurchaseOrder.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: PurchaseOrderStatus;

  @Column({
    comment: 'Giá trị của trường currency trong bản ghi PurchaseOrder.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Giá trị của trường totalAmount trong bản ghi PurchaseOrder.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường deliveryLocationId.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment: 'Giá trị của trường paymentTerms trong bản ghi PurchaseOrder.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường budgetCommittedAt.',
    name: 'budget_committed_at',
    type: timestampColumnType,
    nullable: true,
  })
  budgetCommittedAt!: Date | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường approvalInstanceId.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment: 'Giá trị của trường approvalStatus trong bản ghi PurchaseOrder.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseOrderApprovalStatus;

  @Column({
    comment:
      'Giá trị của trường submitIdempotencyKey trong bản ghi PurchaseOrder.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Cờ trạng thái được biểu diễn bởi trường issuedVersionNumber.',
    name: 'issued_version_number',
    type: 'int',
    nullable: true,
  })
  issuedVersionNumber!: number | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường issuedAt.',
    name: 'issued_at',
    type: timestampColumnType,
    nullable: true,
  })
  issuedAt!: Date | null;

  @Column({
    comment:
      'Giá trị của trường supplierConfirmationStatus trong bản ghi PurchaseOrder.',
    name: 'supplier_confirmation_status',
    type: 'varchar',
    length: 32,
    default: 'pending',
  })
  supplierConfirmationStatus!: PurchaseOrderSupplierConfirmationStatus;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường cancelledAt.',
    name: 'cancelled_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancelledAt!: Date | null;

  @Column({
    comment:
      'Giá trị của trường cancellationReason trong bản ghi PurchaseOrder.',
    name: 'cancellation_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  cancellationReason!: string | null;

  @Column({
    comment:
      'Giá trị của trường cancelIdempotencyKey trong bản ghi PurchaseOrder.',
    name: 'cancel_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  cancelIdempotencyKey!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseOrder.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PurchaseOrder gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
