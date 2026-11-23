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
    comment: 'Định danh duy nhất của budget adjustment request.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu budget adjustment request.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị kind của budget adjustment request.',
    type: 'varchar',
    length: 16,
  })
  kind!: BudgetAdjustmentKind;

  @Column({
    comment: 'Định danh source budget account liên quan.',
    name: 'source_budget_account_id',
    type: 'uuid',
    nullable: true,
  })
  sourceBudgetAccountId!: string | null;

  @Column({
    comment: 'Định danh target budget account liên quan.',
    name: 'target_budget_account_id',
    type: 'uuid',
    nullable: true,
  })
  targetBudgetAccountId!: string | null;

  @Column({
    comment: 'Giá trị amount của budget adjustment request.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Trạng thái hiện tại của budget adjustment request.',
    type: 'varchar',
    length: 24,
    default: 'pending_approval',
  })
  status!: BudgetAdjustmentStatus;

  @Column({
    comment: 'Giá trị reason của budget adjustment request.',
    type: 'text',
    nullable: true,
  })
  reason!: string | null;

  @Column({
    comment: 'Giá trị idempotency key của budget adjustment request.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên budget adjustment request.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác decided trên budget adjustment request.',
    name: 'decided_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  decidedByUserId!: string | null;

  @Column({
    comment:
      'Thời điểm diễn ra thao tác decided trên budget adjustment request.',
    name: 'decided_at',
    type: timestampColumnType,
    nullable: true,
  })
  decidedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget adjustment request.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật budget adjustment request gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
