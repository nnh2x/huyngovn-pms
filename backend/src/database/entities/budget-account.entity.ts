import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type OverspendPolicy = 'block' | 'warn' | 'allow_with_approval';
export type BudgetAccountStatus = 'active' | 'inactive';

@Entity({ name: 'budget_accounts' })
@Index(['tenantId', 'code'], { unique: true })
export class BudgetAccount {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tài khoản ngân sách.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của tài khoản ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh kỳ tài chính của tài khoản ngân sách.',
    name: 'fiscal_period_id',
    type: 'uuid',
  })
  fiscalPeriodId!: string;

  @Column({
    comment: 'Định danh trung tâm chi phí của tài khoản ngân sách.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment:
      'Định danh phòng ban (đơn vị tổ chức) được phân bổ ngân sách này; trống nếu tài khoản dùng chung cho mọi phòng ban.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment: 'Định danh danh mục hàng hóa của tài khoản ngân sách.',
    name: 'item_category_id',
    type: 'uuid',
    nullable: true,
  })
  itemCategoryId!: string | null;

  @Column({
    comment: 'Mã nghiệp vụ duy nhất dùng để nhận diện bản ghi.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Tên hiển thị của bản ghi.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Ngưỡng số tiền bắt đầu áp dụng yêu cầu phê duyệt.',
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  approvalThresholdAmount!: string;

  @Column({
    comment: 'Số ngân sách được phân bổ ban đầu.',
    name: 'allocated_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedAmount!: string;

  @Column({
    comment: 'Số ngân sách đang được giữ chỗ.',
    name: 'reserved_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedAmount!: string;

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
    comment: 'Số ngân sách đã thực tế sử dụng.',
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    comment: 'Quy tắc xử lý khi giao dịch vượt ngân sách khả dụng.',
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
    default: 'block',
  })
  overspendPolicy!: OverspendPolicy;

  @Column({
    comment: 'Phiên bản chính sách ngân sách đang được áp dụng.',
    name: 'policy_version',
    type: 'int',
    default: 1,
  })
  policyVersion!: number;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của tài khoản ngân sách.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: BudgetAccountStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tài khoản ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật tài khoản ngân sách gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
