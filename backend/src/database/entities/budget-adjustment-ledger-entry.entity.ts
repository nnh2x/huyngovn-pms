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
    comment: 'Định danh duy nhất của bút toán điều chỉnh ngân sách.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của bút toán điều chỉnh ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Index()
  @Column({
    comment: 'Định danh tài khoản ngân sách của bút toán điều chỉnh ngân sách.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment:
      'Định danh yêu cầu điều chỉnh ngân sách của bút toán điều chỉnh ngân sách.',
    name: 'adjustment_request_id',
    type: 'uuid',
    nullable: true,
  })
  adjustmentRequestId!: string | null;

  @Column({
    comment: 'Loại bút toán tăng hoặc giảm ngân sách.',
    name: 'entry_type',
    type: 'varchar',
    length: 24,
  })
  entryType!: BudgetLedgerEntryType;

  @Column({
    comment: 'Mức thay đổi của số dư amount do bút toán này.',
    name: 'amount_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amountDelta!: string;

  @Column({
    comment:
      'Số dư ngân sách còn lại ngay sau khi ghi nhận bút toán điều chỉnh.',
    name: 'balance_after',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  balanceAfter!: string;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên bút toán điều chỉnh ngân sách.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bút toán điều chỉnh ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
