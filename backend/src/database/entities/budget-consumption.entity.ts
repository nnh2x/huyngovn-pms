import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BudgetConsumptionKind = 'consume' | 'reverse';

@Entity({ name: 'budget_consumptions' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class BudgetConsumption {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của budget consumption.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu budget consumption.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh po budget commitment liên quan.',
    name: 'po_budget_commitment_id',
    type: 'uuid',
  })
  poBudgetCommitmentId!: string;

  @Column({
    comment: 'Định danh budget account liên quan.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Giá trị kind của budget consumption.',
    type: 'varchar',
    length: 16,
  })
  kind!: BudgetConsumptionKind;

  @Column({
    comment: 'Giá trị amount của budget consumption.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị source reference của budget consumption.',
    name: 'source_reference',
    type: 'varchar',
    length: 128,
  })
  sourceReference!: string;

  @Column({
    comment: 'Giá trị idempotency key của budget consumption.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget consumption.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
