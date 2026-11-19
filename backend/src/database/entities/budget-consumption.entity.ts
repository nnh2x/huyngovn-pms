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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'po_budget_commitment_id', type: 'uuid' })
  poBudgetCommitmentId!: string;

  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @Column({ type: 'varchar', length: 16 })
  kind!: BudgetConsumptionKind;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount!: string;

  @Column({ name: 'source_reference', type: 'varchar', length: 128 })
  sourceReference!: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
