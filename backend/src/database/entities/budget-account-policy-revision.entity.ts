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
    comment: 'Định danh duy nhất của bản ghi BudgetAccountPolicyRevision.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetAccountPolicyRevision.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường budgetAccountId.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment:
      'Giá trị của trường version trong bản ghi BudgetAccountPolicyRevision.',
    type: 'int',
  })
  version!: number;

  @Column({
    comment:
      'Giá trị của trường approvalThresholdAmount trong bản ghi BudgetAccountPolicyRevision.',
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  approvalThresholdAmount!: string;

  @Column({
    comment:
      'Giá trị của trường overspendPolicy trong bản ghi BudgetAccountPolicyRevision.',
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
  })
  overspendPolicy!: OverspendPolicy;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetAccountPolicyRevision.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
