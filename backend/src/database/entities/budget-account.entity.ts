import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { CostCenter } from './cost-center.entity';
import { FiscalPeriod } from './fiscal-period.entity';
import { ItemCategory } from './item-category.entity';

export type OverspendPolicy = 'block' | 'warn' | 'allow_with_approval';
export type BudgetAccountStatus = 'active' | 'inactive';

@Entity({ name: 'budget_accounts' })
@Index(['tenantId', 'fiscalPeriodId', 'code'], { unique: true })
export class BudgetAccount {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'fiscal_period_id', type: 'uuid' })
  fiscalPeriodId!: string;

  @ManyToOne(() => FiscalPeriod, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'fiscal_period_id' })
  fiscalPeriod!: FiscalPeriod;

  @Column({ type: 'varchar', length: 64 })
  code!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'cost_center_id', type: 'uuid', nullable: true })
  costCenterId!: string | null;

  @ManyToOne(() => CostCenter, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'cost_center_id' })
  costCenter!: CostCenter | null;

  @Column({ name: 'item_category_id', type: 'uuid', nullable: true })
  itemCategoryId!: string | null;

  @ManyToOne(() => ItemCategory, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'item_category_id' })
  itemCategory!: ItemCategory | null;

  @Column({
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  approvalThresholdAmount!: string;

  @Column({
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
    default: 'block',
  })
  overspendPolicy!: OverspendPolicy;

  @Column({ name: 'is_period_default', type: 'boolean', default: false })
  isPeriodDefault!: boolean;

  @Column({ type: 'varchar', length: 16, default: 'active' })
  status!: BudgetAccountStatus;

  @Column({ name: 'policy_revision', type: 'int', default: 1 })
  policyRevision!: number;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}