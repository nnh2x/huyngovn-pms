import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SupplierQuotationStatus = 'draft' | 'submitted' | 'withdrawn';

@Entity({ name: 'supplier_quotations' })
@Index(['buyerTenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventSupplierInvitationId'], { unique: true })
export class SupplierQuotation {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierQuotation.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường buyerTenantId.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierTenantId.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventId.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventSupplierInvitationId.',
    name: 'sourcing_event_supplier_invitation_id',
    type: 'uuid',
  })
  sourcingEventSupplierInvitationId!: string;

  @Column({
    comment:
      'Giá trị của trường documentNumber trong bản ghi SupplierQuotation.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi SupplierQuotation.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SupplierQuotationStatus;

  @Column({
    comment: 'Giá trị của trường currency trong bản ghi SupplierQuotation.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Giá trị của trường validityDate trong bản ghi SupplierQuotation.',
    name: 'validity_date',
    type: 'date',
  })
  validityDate!: string;

  @Column({
    comment: 'Giá trị của trường leadTimeDays trong bản ghi SupplierQuotation.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment: 'Giá trị của trường totalAmount trong bản ghi SupplierQuotation.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment:
      'Giá trị của trường submitIdempotencyKey trong bản ghi SupplierQuotation.',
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

  @Column({
    comment:
      'Giá trị của trường revisionNumber trong bản ghi SupplierQuotation.',
    name: 'revision_number',
    type: 'int',
    default: 0,
  })
  revisionNumber!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi SupplierQuotation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
