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

  @Column({ name: 'currency', type: 'varchar', length: 3, default: 'VND' })
  currency!: string;

  @Column({ name: 'base_currency', type: 'varchar', length: 3, default: 'VND' })
  baseCurrency!: string;

  @Column({ name: 'exchange_rate', type: 'decimal', precision: 20, scale: 10, default: '1' })
  exchangeRate!: string;

  @Column({ name: 'exchange_rate_date', type: 'date', nullable: true })
  exchangeRateDate!: string | null;

  @Column({ name: 'exchange_rate_source', type: 'varchar', length: 32, nullable: true })
  exchangeRateSource!: string | null;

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
    comment: 'Ngày bên yêu cầu cần nhận hàng hoặc hoàn tất dịch vụ.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({ name: 'expires_at', type: 'date', nullable: true })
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
