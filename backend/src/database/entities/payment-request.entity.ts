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
    comment: 'Định danh duy nhất của yêu cầu thanh toán.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của yêu cầu thanh toán.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh tenant của nhà cung cấp của yêu cầu thanh toán.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh hóa đơn nhà cung cấp của yêu cầu thanh toán.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Số tiền đề nghị thanh toán cho hóa đơn.',
    name: 'payment_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  paymentAmount!: string;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của yêu cầu thanh toán.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: PaymentRequestStatus;

  @Column({
    comment:
      'Mã tham chiếu do hệ thống hoặc ngân hàng cấp cho giao dịch thanh toán.',
    name: 'payment_reference',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  paymentReference!: string | null;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác tạo mới trên yêu cầu thanh toán.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác ghi nhận chính thức trên yêu cầu thanh toán.',
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác ghi nhận chính thức đối với yêu cầu thanh toán.',
    name: 'posted_at',
    type: timestampColumnType,
    nullable: true,
  })
  postedAt!: Date | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên yêu cầu thanh toán.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo yêu cầu thanh toán.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật yêu cầu thanh toán gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
