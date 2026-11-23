import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PrBudgetReservationStatus = 'active' | 'released';
export type PrBudgetReleaseReason =
  'cancel' | 'recall' | 'reject' | 'adjust' | 'submit' | 'commit';

@Entity({ name: 'pr_budget_reservations' })
@Index(['purchaseRequisitionLineId'], {
  unique: true,
  where: "status = 'active'",
})
export class PrBudgetReservation {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh yêu cầu mua hàng của khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment:
      'Định danh dòng yêu cầu mua hàng của khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment:
      'Định danh tài khoản ngân sách của khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Số ngân sách đã cam kết cho giao dịch.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({
    comment:
      'Trạng thái xử lý hiện tại của khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: PrBudgetReservationStatus;

  @Column({
    comment:
      'Phiên bản tập dòng dùng để phát hiện dữ liệu đã thay đổi khi xử lý.',
    name: 'line_version',
    type: 'int',
  })
  lineVersion!: number;

  @Column({
    comment: 'Lý do giải phóng khoản ngân sách đã giữ chỗ.',
    name: 'release_reason',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  releaseReason!: PrBudgetReleaseReason | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác giải phóng ngân sách đối với khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    name: 'released_at',
    type: timestampColumnType,
    nullable: true,
  })
  releasedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo khoản giữ chỗ ngân sách cho yêu cầu mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật khoản giữ chỗ ngân sách cho yêu cầu mua hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
