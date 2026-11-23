import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BudgetAdjustmentKind = 'increase' | 'decrease' | 'transfer';
export type BudgetAdjustmentStatus =
  'pending_approval' | 'approved' | 'rejected' | 'cancelled';

@Entity({ name: 'budget_adjustment_requests' })
@Index(['tenantId', 'idempotencyKey'], {
  unique: true,
  where: 'idempotency_key IS NOT NULL',
})
export class BudgetAdjustmentRequest {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi BudgetAdjustmentRequest.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetAdjustmentRequest.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường kind trong bản ghi BudgetAdjustmentRequest.',
    type: 'varchar',
    length: 16,
  })
  kind!: BudgetAdjustmentKind;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourceBudgetAccountId.',
    name: 'source_budget_account_id',
    type: 'uuid',
    nullable: true,
  })
  sourceBudgetAccountId!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường targetBudgetAccountId.',
    name: 'target_budget_account_id',
    type: 'uuid',
    nullable: true,
  })
  targetBudgetAccountId!: string | null;

  @Column({
    comment: 'Giá trị của trường amount trong bản ghi BudgetAdjustmentRequest.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi BudgetAdjustmentRequest.',
    type: 'varchar',
    length: 24,
    default: 'pending_approval',
  })
  status!: BudgetAdjustmentStatus;

  @Column({
    comment: 'Giá trị của trường reason trong bản ghi BudgetAdjustmentRequest.',
    type: 'text',
    nullable: true,
  })
  reason!: string | null;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi BudgetAdjustmentRequest.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường decidedByUserId.',
    name: 'decided_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  decidedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường decidedAt.',
    name: 'decided_at',
    type: timestampColumnType,
    nullable: true,
  })
  decidedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetAdjustmentRequest.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi BudgetAdjustmentRequest gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
