import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PurchaseRequisitionStatus =
  | 'draft'
  | 'submitted'
  | 'pending_approval'
  | 'approved'
  | 'returned'
  | 'closed'
  | 'cancelled'
  | 'recalled'
  | 'rejected';

export type PurchaseRequisitionApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected' | 'returned';

export type PrCancellationScope = 'full' | 'partial';

/** Lifecycle of a PR cancellation approval request (independent of the PR's own approval). */
export type PrCancellationApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected' | 'withdrawn';

/** Per-line selection stored while a partial cancellation awaits approval. */
export type PrCancellationSelection = {
  lineId: string;
  quantity: string | null;
};

@Entity({ name: 'purchase_requisitions' })
@Index(['tenantId', 'documentNumber'], { unique: true })
export class PurchaseRequisition {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của yêu cầu mua hàng.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của yêu cầu mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của yêu cầu mua hàng.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: PurchaseRequisitionStatus;

  @Column({
    comment:
      'Loại yêu cầu mua hàng: hàng hóa (goods), dịch vụ (service) hoặc hỗn hợp cả hai (mixed).',
    name: 'requisition_type',
    type: 'varchar',
    length: 16,
    default: 'goods',
  })
  requisitionType!: 'goods' | 'service' | 'mixed';

  @Column({
    comment:
      'Mã tiền tệ giao dịch chính của yêu cầu (giá trị trên các dòng tính theo tiền tệ này; là phần tử đầu tiên của quotation_currencies).',
    name: 'currency',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment:
      'Danh sách tiền tệ chấp nhận báo giá cho yêu cầu này (nhà cung cấp được báo giá bằng bất kỳ tiền tệ nào trong danh sách); phần tử đầu tiên là tiền tệ chính của yêu cầu.',
    name: 'quotation_currencies',
    type: 'simple-json',
    nullable: true,
  })
  quotationCurrencies!: string[] | null;

  @Column({
    comment:
      'Snapshot tỷ giá quy đổi từ từng tiền tệ chấp nhận báo giá sang tiền tệ cơ sở tại thời điểm tạo yêu cầu (mảng [{currency, baseCurrency, rate, rateDate, source}]); rate null khi chưa có tỷ giá trong danh mục. Chỉ để đối chiếu báo giá, không dùng quy đổi ngân sách.',
    name: 'quotation_exchange_rates',
    type: 'simple-json',
    nullable: true,
  })
  quotationExchangeRates!:
    | {
        currency: string;
        baseCurrency: string;
        rate: string | null;
        rateDate: string | null;
        source: string | null;
      }[]
    | null;

  @Column({
    comment:
      'Tiền tệ cơ sở dùng để quy đổi và báo cáo (thường là VND) cho yêu cầu.',
    name: 'base_currency',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  baseCurrency!: string;

  @Column({
    comment: 'Định danh kỳ tài chính của yêu cầu mua hàng.',
    name: 'fiscal_period_id',
    type: 'uuid',
  })
  fiscalPeriodId!: string;

  @Column({
    comment: 'Tiêu đề ngắn mô tả nội dung bản ghi.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  title!: string | null;

  @Column({
    comment: 'Định danh đơn vị tổ chức của yêu cầu mua hàng.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment:
      'Kho giao được chỉ định khi yêu cầu giao hàng tại điểm chỉ định; trống khi không yêu cầu giao tại điểm chỉ định.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment:
      'Cờ yêu cầu giao hàng tại điểm chỉ định: true khi PR yêu cầu giao theo từng điểm giao trên các dòng (phân bổ nằm trên dòng hàng; phí giao ghi nhận ở giai đoạn báo giá theo phân bổ, không tạo dòng phí riêng trên PR).',
    name: 'require_delivery',
    type: 'boolean',
    default: false,
  })
  requireDelivery!: boolean;

  @Column({
    comment: 'Ngày bên yêu cầu cần nhận hàng hoặc hoàn tất dịch vụ.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment:
      'Ngày hết hạn hiệu lực của yêu cầu; quá ngày này yêu cầu không còn được xử lý tiếp.',
    name: 'expires_at',
    type: 'date',
    nullable: true,
  })
  expiresAt!: string | null;

  @Column({
    comment: 'Ghi chú chung của yêu cầu mua hàng.',
    type: 'text',
    nullable: true,
  })
  notes!: string | null;

  @Column({
    comment: 'Định danh phiên phê duyệt của yêu cầu mua hàng.',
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
  approvalStatus!: PurchaseRequisitionApprovalStatus;

  @Column({
    comment: 'Số phiên bản chỉnh sửa của chứng từ.',
    name: 'revision_number',
    type: 'int',
    default: 1,
  })
  revisionNumber!: number;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác gửi xử lý trên yêu cầu mua hàng.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Phiên bản tập dòng dùng để phát hiện dữ liệu đã thay đổi khi xử lý.',
    name: 'line_version',
    type: 'int',
    default: 1,
  })
  lineVersion!: number;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên yêu cầu mua hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment:
      'Người yêu cầu mua hàng (requester) của chứng từ; có thể khác người tạo khi tạo hộ. Danh sách PR lọc/hiển thị theo người yêu cầu và người tạo tách bạch.',
    name: 'requested_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  requestedByUserId!: string | null;

  @Column({
    comment: 'Trạng thái PR ngay trước khi bị hủy, phục vụ truy vết hủy PR.',
    name: 'previous_status',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  previousStatus!: PurchaseRequisitionStatus | null;

  @Column({
    comment:
      'Phạm vi hủy PR (full = toàn bộ nhu cầu đủ điều kiện, partial = theo từng dòng/số lượng chọn).',
    name: 'cancellation_scope',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  cancellationScope!: PrCancellationScope | null;

  @Column({
    comment:
      'Mã lý do hủy PR do Buyer khai báo (VD: demand_cancelled, duplicate_request, incorrect_information).',
    name: 'cancellation_reason_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  cancellationReasonCode!: string | null;

  @Column({
    comment:
      'Ghi chú hủy PR chỉ dùng nội bộ phía Buyer; không gửi cho nhà cung cấp.',
    name: 'cancellation_remark',
    type: 'text',
    nullable: true,
  })
  cancellationRemark!: string | null;

  @Column({
    comment:
      'Thông điệp hủy PR gửi cho nhà cung cấp khi RFQ liên quan bị ảnh hưởng.',
    name: 'cancellation_supplier_message',
    type: 'text',
    nullable: true,
  })
  cancellationSupplierMessage!: string | null;

  @Column({
    comment:
      'Định danh yêu cầu hủy (approval instance khi qua phê duyệt, UUID sinh tại thời điểm hủy trực tiếp).',
    name: 'cancellation_request_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationRequestId!: string | null;

  @Column({
    comment:
      'Phiên phê duyệt hủy PR (document type cancellation) khi cấu hình phê duyệt yêu cầu duyệt trước.',
    name: 'cancellation_approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationApprovalInstanceId!: string | null;

  @Column({
    comment:
      'Trạng thái phê duyệt yêu cầu hủy PR (none/pending/approved/rejected/withdrawn). Khi pending, PR bị khóa tạo RFQ/PO và sửa đổi.',
    name: 'cancellation_approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  cancellationApprovalStatus!: PrCancellationApprovalStatus;

  @Column({
    comment:
      'Các dòng PR được chọn hủy một phần kèm số lượng, lưu trong lúc chờ phê duyệt hủy.',
    name: 'cancellation_selections',
    type: 'simple-json',
    nullable: true,
  })
  cancellationSelections!: PrCancellationSelection[] | null;

  @Column({
    comment: 'Người gửi yêu cầu hủy PR.',
    name: 'cancellation_requested_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationRequestedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm gửi yêu cầu hủy PR.',
    name: 'cancellation_requested_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancellationRequestedAt!: Date | null;

  @Column({
    comment:
      'Người phê duyệt cuối cùng yêu cầu hủy PR (khi qua Approval Workflow).',
    name: 'cancellation_approved_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationApprovedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm yêu cầu hủy PR được phê duyệt hoàn tất.',
    name: 'cancellation_approved_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancellationApprovedAt!: Date | null;

  @Column({
    comment:
      'Người thực hiện hủy PR (người yêu cầu khi hủy trực tiếp; người phê duyệt cuối khi qua workflow).',
    name: 'cancelled_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  cancelledByUserId!: string | null;

  @Column({
    comment: 'Thời điểm PR bị hủy chính thức.',
    name: 'cancelled_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancelledAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo yêu cầu mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật yêu cầu mua hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
