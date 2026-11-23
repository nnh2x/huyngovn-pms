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
    comment: 'Định danh duy nhất của bản ghi BudgetAdjustmentLedgerEntry.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetAdjustmentLedgerEntry.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Index()
  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường budgetAccountId.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường adjustmentRequestId.',
    name: 'adjustment_request_id',
    type: 'uuid',
    nullable: true,
  })
  adjustmentRequestId!: string | null;

  @Column({
    comment:
      'Giá trị của trường entryType trong bản ghi BudgetAdjustmentLedgerEntry.',
    name: 'entry_type',
    type: 'varchar',
    length: 24,
  })
  entryType!: BudgetLedgerEntryType;

  @Column({
    comment:
      'Giá trị của trường amountDelta trong bản ghi BudgetAdjustmentLedgerEntry.',
    name: 'amount_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amountDelta!: string;

  @Column({
    comment:
      'Giá trị của trường balanceAfter trong bản ghi BudgetAdjustmentLedgerEntry.',
    name: 'balance_after',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  balanceAfter!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetAdjustmentLedgerEntry.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
