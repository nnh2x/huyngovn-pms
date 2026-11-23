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
    comment: 'Định danh duy nhất của payment request.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu payment request.',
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
    comment: 'Định danh supplier invoice liên quan.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment: 'Giá trị document number của payment request.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Giá trị payment amount của payment request.',
    name: 'payment_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  paymentAmount!: string;

  @Column({
    comment: 'Giá trị currency của payment request.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Trạng thái hiện tại của payment request.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: PaymentRequestStatus;

  @Column({
    comment: 'Giá trị payment reference của payment request.',
    name: 'payment_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  paymentReference!: string | null;

  @Column({
    comment: 'Giá trị create idempotency key của payment request.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment: 'Giá trị post idempotency key của payment request.',
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác posted trên payment request.',
    name: 'posted_at',
    type: timestampColumnType,
    nullable: true,
  })
  postedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên payment request.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo payment request.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật payment request gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
