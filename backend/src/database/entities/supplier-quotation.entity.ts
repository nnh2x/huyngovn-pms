import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type NegotiationDisplayStatus = 'none' | 'negotiating' | 'negotiated';

export type SupplierQuotationStatus =
  'draft' | 'submitted' | 'withdrawn' | 'closed' | 'cancelled';

export type BuyerQuotationDecision = 'accepted' | 'rejected';

@Entity({ name: 'supplier_quotations' })
@Index(['buyerTenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventSupplierInvitationId'], {
  unique: true,
  where: "status IN ('draft', 'submitted')",
})
export class SupplierQuotation {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của báo giá nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant của bên mua của báo giá nhà cung cấp.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment: 'Định danh tenant của nhà cung cấp của báo giá nhà cung cấp.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh sự kiện tìm nguồn cung của báo giá nhà cung cấp.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Định danh lời mời nhà cung cấp của báo giá nhà cung cấp.',
    name: 'sourcing_event_supplier_invitation_id',
    type: 'uuid',
  })
  sourcingEventSupplierInvitationId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của báo giá nhà cung cấp.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SupplierQuotationStatus;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Ngày cuối cùng báo giá còn hiệu lực.',
    name: 'validity_date',
    type: 'date',
  })
  validityDate!: string;

  @Column({
    comment:
      'Phản hồi điều kiện thanh toán của Supplier: trạng thái, giá trị đề xuất, giá trị đã thống nhất và ghi chú.',
    name: 'payment_terms_response',
    type: 'simple-json',
    nullable: true,
  })
  paymentTermsResponse!: Record<string, unknown> | null;

  @Column({
    comment:
      'Phản hồi điều kiện giao hàng của Supplier: trạng thái, giá trị đề xuất, giá trị đã thống nhất và ghi chú.',
    name: 'delivery_terms_response',
    type: 'simple-json',
    nullable: true,
  })
  deliveryTermsResponse!: Record<string, unknown> | null;

  @Column({
    comment: 'Số ngày nhà cung cấp cần để giao hàng kể từ khi nhận đơn.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment: 'Tổng giá trị tiền của báo giá nhà cung cấp.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác gửi xử lý trên báo giá nhà cung cấp.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác gửi xử lý đối với báo giá nhà cung cấp.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên báo giá nhà cung cấp.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment: 'Số phiên bản chỉnh sửa của chứng từ.',
    name: 'revision_number',
    type: 'int',
    default: 0,
  })
  revisionNumber!: number;

  @Column({
    comment:
      'Trạng thái đàm phán đã lưu (none/negotiating/negotiated), được job quét mỗi 2 phút cập nhật từ các vòng đàm phán và quyết định của bên mua; frontend chỉ hiển thị giá trị này từ API.',
    name: 'negotiation_status',
    type: 'varchar',
    length: 16,
    default: 'none',
  })
  negotiationStatus!: NegotiationDisplayStatus;

  @Column({
    comment:
      'Quyết định deal giá của bên mua trên báo giá: accepted (chấp nhận) hoặc rejected (từ chối); để trống khi chưa xử lý.',
    name: 'buyer_decision',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  buyerDecision!: BuyerQuotationDecision | null;

  @Column({
    comment:
      'Ghi chú kèm quyết định deal giá của bên mua (ví dụ yêu cầu giảm giá), gửi kèm thông báo cho nhà cung cấp.',
    name: 'buyer_decision_note',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  buyerDecisionNote!: string | null;

  @Column({
    comment: 'Thời điểm bên mua ra quyết định chấp nhận/từ chối báo giá.',
    name: 'buyer_decision_at',
    type: timestampColumnType,
    nullable: true,
  })
  buyerDecisionAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng bên mua ra quyết định chấp nhận/từ chối báo giá.',
    name: 'buyer_decision_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  buyerDecisionByUserId!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo báo giá nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật báo giá nhà cung cấp gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
