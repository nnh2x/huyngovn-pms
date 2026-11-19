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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 16 })
  eventType!: BudgetLedgerEventType;

  @Column({ name: 'event_key', type: 'varchar', length: 255 })
  eventKey!: string;

  @Column({ name: 'source_type', type: 'varchar', length: 64 })
  sourceType!: string;

  @Column({ name: 'source_id', type: 'varchar', length: 128 })
  sourceId!: string;

  @Column({
    name: 'allocated_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedDelta!: string;

  @Column({
    name: 'reserved_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedDelta!: string;

  @Column({
    name: 'committed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedDelta!: string;

  @Column({
    name: 'consumed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedDelta!: string;

  @Column({
    name: 'allocated_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  allocatedBalance!: string;

  @Column({
    name: 'reserved_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedBalance!: string;

  @Column({
    name: 'committed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  committedBalance!: string;

  @Column({
    name: 'consumed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  consumedBalance!: string;

  @Column({ name: 'created_by_user_id', type: 'uuid', nullable: true })
  createdByUserId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
