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
export type PurchaseOrderSourceType = 'rfq' | 'pr';

export type PurchaseOrderApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected' | 'returned';

export type PurchaseOrderSupplierConfirmationStatus =
  'pending' | 'acknowledged' | 'rejected' | 'change_requested';

@Entity({ name: 'purchase_orders' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventId'])
export class PurchaseOrder {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của đơn mua hàng.',
  })
  id!: string;

  @Column({ name: 'source_type', type: 'varchar', length: 8, default: 'rfq' })
  sourceType!: PurchaseOrderSourceType;

  @Column({
    name: 'source_purchase_requisition_id',
    type: 'uuid',
    nullable: true,
  })
  sourcePurchaseRequisitionId!: string | null;

  @Column({ name: 'po_date', type: 'date', default: () => 'CURRENT_DATE' })
  poDate!: string;

  @Column({ name: 'po_type', type: 'varchar', length: 16, nullable: true })
  poType!: string | null;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh tenant của nhà cung cấp của đơn mua hàng.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh lần tạo đơn mua hàng của đơn mua hàng.',
    name: 'purchase_order_generation_id',
    type: 'uuid',
    nullable: true,
  })
  purchaseOrderGenerationId!: string | null;

  @Column({
    comment: 'Định danh sự kiện tìm nguồn cung của đơn mua hàng.',
    name: 'sourcing_event_id',
    type: 'uuid',
    nullable: true,
  })
  sourcingEventId!: string | null;

  @Column({
    comment: 'Định danh quyết định trao thầu của đơn mua hàng.',
    name: 'award_id',
    type: 'uuid',
    nullable: true,
  })
  awardId!: string | null;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của đơn mua hàng.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: PurchaseOrderStatus;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment:
      'Tiền tệ cơ sở dùng để quy đổi và báo cáo (thường là VND) cho đơn mua hàng.',
    name: 'base_currency',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  baseCurrency!: string;

  @Column({
    comment:
      'Tỷ giá quy đổi từ tiền tệ giao dịch sang tiền tệ cơ sở áp dụng cho đơn này (1 khi trùng tiền tệ); nhân tổng tiền tệ giao dịch ra giá trị tương đương tiền tệ cơ sở.',
    name: 'exchange_rate',
    type: 'decimal',
    precision: 20,
    scale: 10,
    default: '1',
  })
  exchangeRate!: string;

  @Column({
    comment: 'Ngày hiệu lực của tỷ giá quy đổi đã áp dụng cho đơn mua hàng.',
    name: 'exchange_rate_date',
    type: 'date',
    nullable: true,
  })
  exchangeRateDate!: string | null;

  @Column({
    comment:
      'Nguồn cung cấp tỷ giá đã áp dụng (ví dụ nhập tay, cùng tiền tệ, hoặc tên hệ thống tỷ giá).',
    name: 'exchange_rate_source',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  exchangeRateSource!: string | null;

  @Column({
    comment: 'Tổng giá trị tiền của đơn mua hàng.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    name: 'shipping_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  shippingAmount!: string;

  @Column({
    comment: 'Định danh địa điểm giao nhận của đơn mua hàng.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment: 'Điều khoản và thời hạn thanh toán đã thỏa thuận.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment:
      'Điều kiện thanh toán đã thống nhất được kế thừa vào PO tại thời điểm tạo từ Award; độc lập với Master Data.',
    name: 'payment_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  paymentTermsSnapshot!: Record<string, unknown> | null;

  @Column({
    comment:
      'Điều kiện giao hàng đã thống nhất được kế thừa vào PO tại thời điểm tạo từ Award; độc lập với Master Data.',
    name: 'delivery_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  deliveryTermsSnapshot!: Record<string, unknown> | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác cam kết ngân sách đối với đơn mua hàng.',
    name: 'budget_committed_at',
    type: timestampColumnType,
    nullable: true,
  })
  budgetCommittedAt!: Date | null;

  @Column({
    comment: 'Định danh phiên phê duyệt của đơn mua hàng.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment: 'Trạng thái phê duyệt hiện tại của chứng từ.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseOrderApprovalStatus;

  @Column({
    comment: 'Khóa chống thực hiện trùng thao tác gửi xử lý trên đơn mua hàng.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Số thứ tự hoặc số chứng từ dùng để nhận diện đơn mua hàng.',
    name: 'issued_version_number',
    type: 'int',
    nullable: true,
  })
  issuedVersionNumber!: number | null;

  @Column({
    comment: 'Thời điểm hoàn tất thao tác phát hành đối với đơn mua hàng.',
    name: 'issued_at',
    type: timestampColumnType,
    nullable: true,
  })
  issuedAt!: Date | null;

  @Column({
    comment: 'Trạng thái nhà cung cấp xác nhận tiếp nhận đơn mua hàng.',
    name: 'supplier_confirmation_status',
    type: 'varchar',
    length: 32,
    default: 'pending',
  })
  supplierConfirmationStatus!: PurchaseOrderSupplierConfirmationStatus;

  @Column({
    comment: 'Thời điểm hoàn tất thao tác hủy đối với đơn mua hàng.',
    name: 'cancelled_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancelledAt!: Date | null;

  @Column({
    comment: 'Lý do hủy đơn mua hàng.',
    name: 'cancellation_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  cancellationReason!: string | null;

  @Column({
    comment: 'Khóa chống thực hiện trùng thao tác hủy trên đơn mua hàng.',
    name: 'cancel_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  cancelIdempotencyKey!: string | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên đơn mua hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật đơn mua hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
