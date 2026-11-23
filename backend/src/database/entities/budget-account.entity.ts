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
    comment: 'Định danh duy nhất của budget account.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu budget account.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh fiscal period liên quan.',
    name: 'fiscal_period_id',
    type: 'uuid',
  })
  fiscalPeriodId!: string;

  @Column({
    comment: 'Định danh cost center liên quan.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment: 'Định danh item category liên quan.',
    name: 'item_category_id',
    type: 'uuid',
    nullable: true,
  })
  itemCategoryId!: string | null;

  @Column({
    comment: 'Giá trị code của budget account.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị name của budget account.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị approval threshold amount của budget account.',
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  approvalThresholdAmount!: string;

  @Column({
    comment: 'Giá trị allocated amount của budget account.',
    name: 'allocated_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedAmount!: string;

  @Column({
    comment: 'Giá trị reserved amount của budget account.',
    name: 'reserved_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedAmount!: string;

  @Column({
    comment: 'Giá trị committed amount của budget account.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({
    comment: 'Giá trị consumed amount của budget account.',
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    comment: 'Giá trị overspend policy của budget account.',
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
    default: 'block',
  })
  overspendPolicy!: OverspendPolicy;

  @Column({
    comment: 'Giá trị policy version của budget account.',
    name: 'policy_version',
    type: 'int',
    default: 1,
  })
  policyVersion!: number;

  @Column({
    comment: 'Trạng thái hiện tại của budget account.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: BudgetAccountStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget account.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật budget account gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
