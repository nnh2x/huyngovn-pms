import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PaymentRequestStatus = 'draft' | 'posted' | 'cancelled';

@Entity({ name: 'payment_requests' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'createIdempotencyKey'], { unique: true })
export class PaymentRequest {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi PaymentRequest.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PaymentRequest.',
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
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierInvoiceId.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment: 'Giá trị của trường documentNumber trong bản ghi PaymentRequest.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Giá trị của trường paymentAmount trong bản ghi PaymentRequest.',
    name: 'payment_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  paymentAmount!: string;

  @Column({
    comment: 'Giá trị của trường currency trong bản ghi PaymentRequest.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi PaymentRequest.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: PaymentRequestStatus;

  @Column({
    comment:
      'Giá trị của trường paymentReference trong bản ghi PaymentRequest.',
    name: 'payment_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  paymentReference!: string | null;

  @Column({
    comment:
      'Giá trị của trường createIdempotencyKey trong bản ghi PaymentRequest.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment:
      'Giá trị của trường postIdempotencyKey trong bản ghi PaymentRequest.',
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường postedAt.',
    name: 'posted_at',
    type: timestampColumnType,
    nullable: true,
  })
  postedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PaymentRequest.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PaymentRequest gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
