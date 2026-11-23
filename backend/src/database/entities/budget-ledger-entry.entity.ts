import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BudgetLedgerEventType =
  'allocate' | 'reserve' | 'release' | 'commit' | 'consume' | 'reverse';

@Entity({ name: 'budget_ledger_entries' })
@Index(['tenantId', 'eventKey'], { unique: true })
export class BudgetLedgerEntry {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của budget ledger entry.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu budget ledger entry.',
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
    comment: 'Giá trị event type của budget ledger entry.',
    name: 'event_type',
    type: 'varchar',
    length: 16,
  })
  eventType!: BudgetLedgerEventType;

  @Column({
    comment: 'Giá trị event key của budget ledger entry.',
    name: 'event_key',
    type: 'varchar',
    length: 255,
  })
  eventKey!: string;

  @Column({
    comment: 'Giá trị source type của budget ledger entry.',
    name: 'source_type',
    type: 'varchar',
    length: 64,
  })
  sourceType!: string;

  @Column({
    comment: 'Định danh source liên quan.',
    name: 'source_id',
    type: 'varchar',
    length: 128,
  })
  sourceId!: string;

  @Column({
    comment: 'Giá trị allocated delta của budget ledger entry.',
    name: 'allocated_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedDelta!: string;

  @Column({
    comment: 'Giá trị reserved delta của budget ledger entry.',
    name: 'reserved_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedDelta!: string;

  @Column({
    comment: 'Giá trị committed delta của budget ledger entry.',
    name: 'committed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedDelta!: string;

  @Column({
    comment: 'Giá trị consumed delta của budget ledger entry.',
    name: 'consumed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedDelta!: string;

  @Column({
    comment: 'Giá trị allocated balance của budget ledger entry.',
    name: 'allocated_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  allocatedBalance!: string;

  @Column({
    comment: 'Giá trị reserved balance của budget ledger entry.',
    name: 'reserved_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedBalance!: string;

  @Column({
    comment: 'Giá trị committed balance của budget ledger entry.',
    name: 'committed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  committedBalance!: string;

  @Column({
    comment: 'Giá trị consumed balance của budget ledger entry.',
    name: 'consumed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  consumedBalance!: string;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên budget ledger entry.',
    name: 'created_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  createdByUserId!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget ledger entry.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
