import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BudgetLedgerEntryType =
  | 'initial_allocation'
  | 'increase'
  | 'decrease'
  | 'transfer_in'
  | 'transfer_out';

@Entity({ name: 'budget_adjustment_ledger_entries' })
export class BudgetAdjustmentLedgerEntry {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @Column({ name: 'adjustment_request_id', type: 'uuid', nullable: true })
  adjustmentRequestId!: string | null;

  @Column({ name: 'entry_type', type: 'varchar', length: 24 })
  entryType!: BudgetLedgerEntryType;

  @Column({ name: 'amount_delta', type: 'decimal', precision: 18, scale: 2 })
  amountDelta!: string;

  @Column({ name: 'balance_after', type: 'decimal', precision: 18, scale: 2 })
  balanceAfter!: string;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
