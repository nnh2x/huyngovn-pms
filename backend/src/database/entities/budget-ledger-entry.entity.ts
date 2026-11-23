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
    comment: 'Định danh duy nhất của bản ghi BudgetLedgerEntry.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetLedgerEntry.',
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
    comment: 'Giá trị của trường eventType trong bản ghi BudgetLedgerEntry.',
    name: 'event_type',
    type: 'varchar',
    length: 16,
  })
  eventType!: BudgetLedgerEventType;

  @Column({
    comment: 'Giá trị của trường eventKey trong bản ghi BudgetLedgerEntry.',
    name: 'event_key',
    type: 'varchar',
    length: 255,
  })
  eventKey!: string;

  @Column({
    comment: 'Giá trị của trường sourceType trong bản ghi BudgetLedgerEntry.',
    name: 'source_type',
    type: 'varchar',
    length: 64,
  })
  sourceType!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường sourceId.',
    name: 'source_id',
    type: 'varchar',
    length: 128,
  })
  sourceId!: string;

  @Column({
    comment:
      'Giá trị của trường allocatedDelta trong bản ghi BudgetLedgerEntry.',
    name: 'allocated_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedDelta!: string;

  @Column({
    comment:
      'Giá trị của trường reservedDelta trong bản ghi BudgetLedgerEntry.',
    name: 'reserved_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedDelta!: string;

  @Column({
    comment:
      'Giá trị của trường committedDelta trong bản ghi BudgetLedgerEntry.',
    name: 'committed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedDelta!: string;

  @Column({
    comment:
      'Giá trị của trường consumedDelta trong bản ghi BudgetLedgerEntry.',
    name: 'consumed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedDelta!: string;

  @Column({
    comment:
      'Giá trị của trường allocatedBalance trong bản ghi BudgetLedgerEntry.',
    name: 'allocated_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  allocatedBalance!: string;

  @Column({
    comment:
      'Giá trị của trường reservedBalance trong bản ghi BudgetLedgerEntry.',
    name: 'reserved_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedBalance!: string;

  @Column({
    comment:
      'Giá trị của trường committedBalance trong bản ghi BudgetLedgerEntry.',
    name: 'committed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  committedBalance!: string;

  @Column({
    comment:
      'Giá trị của trường consumedBalance trong bản ghi BudgetLedgerEntry.',
    name: 'consumed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  consumedBalance!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  createdByUserId!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetLedgerEntry.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
