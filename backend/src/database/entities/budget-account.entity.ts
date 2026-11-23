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
    comment: 'Định danh duy nhất của bản ghi BudgetAccount.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetAccount.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường fiscalPeriodId.',
    name: 'fiscal_period_id',
    type: 'uuid',
  })
  fiscalPeriodId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường costCenterId.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường itemCategoryId.',
    name: 'item_category_id',
    type: 'uuid',
    nullable: true,
  })
  itemCategoryId!: string | null;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi BudgetAccount.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi BudgetAccount.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment:
      'Giá trị của trường approvalThresholdAmount trong bản ghi BudgetAccount.',
    name: 'approval_threshold_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  approvalThresholdAmount!: string;

  @Column({
    comment: 'Giá trị của trường allocatedAmount trong bản ghi BudgetAccount.',
    name: 'allocated_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedAmount!: string;

  @Column({
    comment: 'Giá trị của trường reservedAmount trong bản ghi BudgetAccount.',
    name: 'reserved_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedAmount!: string;

  @Column({
    comment: 'Giá trị của trường committedAmount trong bản ghi BudgetAccount.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({
    comment: 'Giá trị của trường consumedAmount trong bản ghi BudgetAccount.',
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    comment: 'Giá trị của trường overspendPolicy trong bản ghi BudgetAccount.',
    name: 'overspend_policy',
    type: 'varchar',
    length: 32,
    default: 'block',
  })
  overspendPolicy!: OverspendPolicy;

  @Column({
    comment: 'Giá trị của trường policyVersion trong bản ghi BudgetAccount.',
    name: 'policy_version',
    type: 'int',
    default: 1,
  })
  policyVersion!: number;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi BudgetAccount.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: BudgetAccountStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetAccount.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi BudgetAccount gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
