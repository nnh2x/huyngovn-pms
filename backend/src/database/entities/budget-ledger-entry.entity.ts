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
    comment: 'Định danh duy nhất của bút toán sổ cái ngân sách.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của bút toán sổ cái ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Index()
  @Column({
    comment: 'Định danh tài khoản ngân sách của bút toán sổ cái ngân sách.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 16,
  })
  eventType!: BudgetLedgerEventType;

  @Column({
    comment: 'Khóa duy nhất của sự kiện để ngăn ghi sổ ngân sách trùng lặp.',
    name: 'event_key',
    type: 'varchar',
    length: 255,
  })
  eventKey!: string;

  @Column({
    comment: 'Loại chứng từ nguồn làm phát sinh bút toán ngân sách.',
    name: 'source_type',
    type: 'varchar',
    length: 64,
  })
  sourceType!: string;

  @Column({
    comment:
      'Định danh đối tượng nguồn phát sinh bút toán của bút toán sổ cái ngân sách.',
    name: 'source_id',
    type: 'varchar',
    length: 128,
  })
  sourceId!: string;

  @Column({
    comment: 'Mức thay đổi của số dư allocated do bút toán này.',
    name: 'allocated_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  allocatedDelta!: string;

  @Column({
    comment: 'Mức thay đổi của số dư reserved do bút toán này.',
    name: 'reserved_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  reservedDelta!: string;

  @Column({
    comment: 'Mức thay đổi của số dư committed do bút toán này.',
    name: 'committed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedDelta!: string;

  @Column({
    comment: 'Mức thay đổi của số dư consumed do bút toán này.',
    name: 'consumed_delta',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedDelta!: string;

  @Column({
    comment: 'Số dư ngân sách allocated sau bút toán.',
    name: 'allocated_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  allocatedBalance!: string;

  @Column({
    comment: 'Số dư ngân sách reserved sau bút toán.',
    name: 'reserved_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedBalance!: string;

  @Column({
    comment: 'Số dư ngân sách committed sau bút toán.',
    name: 'committed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  committedBalance!: string;

  @Column({
    comment: 'Số dư ngân sách consumed sau bút toán.',
    name: 'consumed_balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  consumedBalance!: string;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên bút toán sổ cái ngân sách.',
    name: 'created_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  createdByUserId!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bút toán sổ cái ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
