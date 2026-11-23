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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của budget adjustment ledger entry.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu budget adjustment ledger entry.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Index()
  @Column({
    comment: 'Định danh budget account liên quan.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Định danh adjustment request liên quan.',
    name: 'adjustment_request_id',
    type: 'uuid',
    nullable: true,
  })
  adjustmentRequestId!: string | null;

  @Column({
    comment: 'Giá trị entry type của budget adjustment ledger entry.',
    name: 'entry_type',
    type: 'varchar',
    length: 24,
  })
  entryType!: BudgetLedgerEntryType;

  @Column({
    comment: 'Giá trị amount delta của budget adjustment ledger entry.',
    name: 'amount_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amountDelta!: string;

  @Column({
    comment: 'Giá trị balance after của budget adjustment ledger entry.',
    name: 'balance_after',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  balanceAfter!: string;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên budget adjustment ledger entry.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget adjustment ledger entry.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
