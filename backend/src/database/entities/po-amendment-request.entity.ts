import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoAmendmentRequestStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'pending_supplier'
  | 'applied'
  | 'cancelled';

export type PoAmendmentApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected';

export type PoAmendmentSupplierStatus =
  'none' | 'pending' | 'accepted' | 'rejected';

@Entity({ name: 'po_amendment_requests' })
@Index(['purchaseOrderId', 'amendmentNumber'], { unique: true })
@Index(['tenantId', 'submitIdempotencyKey'], { unique: true })
@Index(['tenantId', 'applyIdempotencyKey'], {
  unique: true,
  where: '"apply_idempotency_key" IS NOT NULL',
})
export class PoAmendmentRequest {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của đề nghị sửa đổi đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của đề nghị sửa đổi đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của đề nghị sửa đổi đơn mua hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Số thứ tự lần sửa đổi của đơn mua hàng.',
    name: 'amendment_number',
    type: 'int',
  })
  amendmentNumber!: number;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của đề nghị sửa đổi đơn mua hàng.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: PoAmendmentRequestStatus;

  @Column({
    comment: 'Lý do người dùng thực hiện nghiệp vụ này.',
    type: 'varchar',
    length: 512,
  })
  reason!: string;

  @Column({
    comment: 'Điều khoản và thời hạn thanh toán đã thỏa thuận.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Tổng giá trị PO trước khi áp dụng sửa đổi.',
    name: 'baseline_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineTotalAmount!: string;

  @Column({
    comment: 'Tổng giá trị PO sau thay đổi được đề xuất.',
    name: 'proposed_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedTotalAmount!: string;

  @Column({
    comment: 'Định danh phiên phê duyệt của đề nghị sửa đổi đơn mua hàng.',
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
  approvalStatus!: PoAmendmentApprovalStatus;

  @Column({
    comment: 'Trạng thái phản hồi của nhà cung cấp đối với đề nghị sửa đổi PO.',
    name: 'supplier_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  supplierStatus!: PoAmendmentSupplierStatus;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác gửi xử lý trên đề nghị sửa đổi đơn mua hàng.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác apply trên đề nghị sửa đổi đơn mua hàng.',
    name: 'apply_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  applyIdempotencyKey!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác áp dụng thay đổi đối với đề nghị sửa đổi đơn mua hàng.',
    name: 'applied_at',
    type: timestampColumnType,
    nullable: true,
  })
  appliedAt!: Date | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên đề nghị sửa đổi đơn mua hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo đề nghị sửa đổi đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật đề nghị sửa đổi đơn mua hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
