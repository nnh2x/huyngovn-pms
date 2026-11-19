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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'varchar', length: 16 })
  kind!: BudgetAdjustmentKind;

  @Column({ name: 'source_budget_account_id', type: 'uuid', nullable: true })
  sourceBudgetAccountId!: string | null;

  @Column({ name: 'target_budget_account_id', type: 'uuid', nullable: true })
  targetBudgetAccountId!: string | null;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount!: string;

  @Column({ type: 'varchar', length: 24, default: 'pending_approval' })
  status!: BudgetAdjustmentStatus;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @Column({ name: 'decided_by_user_id', type: 'uuid', nullable: true })
  decidedByUserId!: string | null;

  @Column({ name: 'decided_at', type: timestampColumnType, nullable: true })
  decidedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
