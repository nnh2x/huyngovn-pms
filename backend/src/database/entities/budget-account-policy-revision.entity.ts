import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { OverspendPolicy } from './budget-account.entity';
import { BudgetAccount } from './budget-account.entity';

@Entity({ name: 'budget_account_policy_revisions' })
@Index(['budgetAccountId', 'revision'], { unique: true })
export class BudgetAccountPolicyRevision {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @ManyToOne(() => BudgetAccount, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_account_id' })
  budgetAccount!: BudgetAccount;

  @Column({ type: 'int' })
  revision!: number;

  @Column({
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  approvalThresholdAmount!: string;

  @Column({ name: 'overspend_policy', type: 'varchar', length: 32 })
  overspendPolicy!: OverspendPolicy;

  @Column({ name: 'changed_by_user_id', type: 'uuid', nullable: true })
  changedByUserId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}