import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'budget_releases' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class BudgetRelease {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của budget release.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu budget release.',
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
    comment: 'Giá trị amount của budget release.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị reason của budget release.',
    type: 'varchar',
    length: 256,
  })
  reason!: string;

  @Column({
    comment: 'Giá trị idempotency key của budget release.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo budget release.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
