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
    comment: 'Định danh duy nhất của budget account policy revision.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu budget account policy revision.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh budget account liên quan.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Giá trị version của budget account policy revision.',
    type: 'int',
  })
  version!: number;

  @Column({
    comment:
      'Giá trị approval threshold amount của budget account policy revision.',
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  approvalThresholdAmount!: string;

  @Column({
    comment: 'Giá trị overspend policy của budget account policy revision.',
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
  })
  overspendPolicy!: OverspendPolicy;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên budget account policy revision.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget account policy revision.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
