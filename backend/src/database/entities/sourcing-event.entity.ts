import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventType = 'rfq' | 'rfp';

export type SourcingEventStatus = 'draft' | 'sent' | 'closed' | 'cancelled';

/**
 * Lifecycle of a cancellation approval request attached to a live
 * (draft/sent) event: `none` = no request, `pending` = waiting for the
 * approval workflow, then terminal `approved` / `rejected` / `withdrawn`.
 */
export type SourcingCancellationApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected' | 'withdrawn';

@Entity({ name: 'sourcing_events' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class SourcingEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sự kiện tìm nguồn cung.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của sự kiện tìm nguồn cung.',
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
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 8,
  })
  eventType!: SourcingEventType;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của sự kiện tìm nguồn cung.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SourcingEventStatus;

  @Column({
    comment: 'Tiêu đề ngắn mô tả nội dung bản ghi.',
    type: 'varchar',
    length: 255,
  })
  title!: string;

  @Column({
    comment:
      'Thời hạn cuối cùng nhà cung cấp được phép gửi hoặc cập nhật báo giá.',
    name: 'response_deadline',
    type: timestampColumnType,
  })
  responseDeadline!: Date;

  @Column({
    comment:
      'Ảnh chụp điều kiện thanh toán Buyer yêu cầu tại thời điểm phát hành RFQ (kèm cấu hình bắt buộc/đàm phán/sai lệch).',
    name: 'payment_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  paymentTermsSnapshot!: Record<string, unknown> | null;

  @Column({
    comment:
      'Ảnh chụp điều kiện giao hàng Buyer yêu cầu tại thời điểm phát hành RFQ (kèm cấu hình bắt buộc/đàm phán/sai lệch).',
    name: 'delivery_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  deliveryTermsSnapshot!: Record<string, unknown> | null;

  @Column({
    comment:
      'Thời gian bắt đầu báo giá: Supplier chỉ được tạo/sửa/nộp báo giá từ thời điểm này đến response_deadline; ngoài khoảng này chỉ được xem. Null = không chặn thời gian bắt đầu.',
    name: 'response_start_at',
    type: timestampColumnType,
    nullable: true,
  })
  responseStartAt!: Date | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác mở các báo giá để đánh giá đối với sự kiện tìm nguồn cung.',
    name: 'quotations_opened_at',
    type: timestampColumnType,
    nullable: true,
  })
  quotationsOpenedAt!: Date | null;

  @Column({
    comment: 'Yêu cầu và điều kiện nhà cung cấp cần đáp ứng.',
    name: 'sourcing_criteria',
    type: 'text',
    nullable: true,
  })
  sourcingCriteria!: string | null;

  @Column({
    comment: 'Mô tả phương pháp và tiêu chí dùng để đánh giá báo giá.',
    name: 'evaluation_criteria',
    type: 'text',
    nullable: true,
  })
  evaluationCriteria!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên sự kiện tìm nguồn cung.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment:
      'Trạng thái nghiệp vụ của sự kiện tìm nguồn cung ngay trước khi bị hủy (draft/sent), phục vụ truy vết hủy RFQ.',
    name: 'previous_status',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  previousStatus!: SourcingEventStatus | null;

  @Column({
    comment:
      'Mã lý do hủy RFQ do Buyer khai báo (VD: no_longer_needed, duplicate_request, incorrect_requirement).',
    name: 'cancellation_reason_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  cancellationReasonCode!: string | null;

  @Column({
    comment:
      'Ghi chú hủy RFQ chỉ dùng nội bộ phía Buyer; không gửi cho nhà cung cấp.',
    name: 'cancellation_internal_remark',
    type: 'text',
    nullable: true,
  })
  cancellationInternalRemark!: string | null;

  @Column({
    comment:
      'Thông điệp hủy RFQ gửi cho nhà cung cấp (hiển thị trên Supplier Portal và trong thông báo).',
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
      'Phiên phê duyệt hủy RFQ (document type cancellation) khi cấu hình phê duyệt yêu cầu duyệt trước.',
    name: 'cancellation_approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationApprovalInstanceId!: string | null;

  @Column({
    comment:
      'Trạng thái phê duyệt yêu cầu hủy RFQ (none/pending/approved/rejected/withdrawn). Khi pending, RFQ giữ nguyên status và toàn bộ mutation bị khóa.',
    name: 'cancellation_approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  cancellationApprovalStatus!: SourcingCancellationApprovalStatus;

  @Column({
    comment: 'Người gửi yêu cầu hủy RFQ.',
    name: 'cancellation_requested_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationRequestedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm gửi yêu cầu hủy RFQ.',
    name: 'cancellation_requested_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancellationRequestedAt!: Date | null;

  @Column({
    comment:
      'Người phê duyệt cuối cùng yêu cầu hủy RFQ (khi qua Approval Workflow).',
    name: 'cancellation_approved_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  cancellationApprovedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm yêu cầu hủy RFQ được phê duyệt hoàn tất.',
    name: 'cancellation_approved_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancellationApprovedAt!: Date | null;

  @Column({
    comment:
      'Người thực hiện hủy RFQ (người yêu cầu khi hủy trực tiếp; người phê duyệt cuối khi qua workflow).',
    name: 'cancelled_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  cancelledByUserId!: string | null;

  @Column({
    comment: 'Thời điểm RFQ bị hủy chính thức.',
    name: 'cancelled_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancelledAt!: Date | null;

  @Column({
    comment: 'Thời điểm Buyer đóng RFQ sau khi award đã duyệt và PO đã tạo đủ.',
    name: 'closed_at',
    type: timestampColumnType,
    nullable: true,
  })
  closedAt!: Date | null;

  @Column({
    comment: 'Người dùng đóng RFQ.',
    name: 'closed_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  closedByUserId!: string | null;

  @Column({
    comment: 'Quyết định trao thầu đã duyệt gắn với lần đóng RFQ này.',
    name: 'closed_award_id',
    type: 'uuid',
    nullable: true,
  })
  closedAwardId!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sự kiện tìm nguồn cung.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật sự kiện tìm nguồn cung gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
