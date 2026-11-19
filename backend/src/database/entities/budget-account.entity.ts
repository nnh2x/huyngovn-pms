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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'fiscal_period_id', type: 'uuid' })
  fiscalPeriodId!: string;

  @Column({ name: 'cost_center_id', type: 'uuid', nullable: true })
  costCenterId!: string | null;

  @Column({ name: 'item_category_id', type: 'uuid', nullable: true })
  itemCategoryId!: string | null;

  @Column({ type: 'varchar', length: 64 })
  code!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  approvalThresholdAmount!: string;

  @Column({
    name: 'allocated_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedAmount!: string;

  @Column({
    name: 'reserved_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedAmount!: string;

  @Column({
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
    default: 'block',
  })
  overspendPolicy!: OverspendPolicy;

  @Column({ name: 'policy_version', type: 'int', default: 1 })
  policyVersion!: number;

  @Column({ type: 'varchar', length: 16, default: 'active' })
  status!: BudgetAccountStatus;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
