import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { OverspendPolicy } from './budget-account.entity';

@Entity({ name: 'budget_account_policy_revisions' })
@Index(['budgetAccountId', 'version'], { unique: true })
export class BudgetAccountPolicyRevision {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiên bản chính sách tài khoản ngân sách.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của phiên bản chính sách tài khoản ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh tài khoản ngân sách của phiên bản chính sách tài khoản ngân sách.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Số phiên bản của cấu hình hoặc chính sách.',
    type: 'int',
  })
  version!: number;

  @Column({
    comment: 'Ngưỡng số tiền bắt đầu áp dụng yêu cầu phê duyệt.',
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  approvalThresholdAmount!: string;

  @Column({
    comment: 'Quy tắc xử lý khi giao dịch vượt ngân sách khả dụng.',
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
  })
  overspendPolicy!: OverspendPolicy;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên phiên bản chính sách tài khoản ngân sách.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiên bản chính sách tài khoản ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
