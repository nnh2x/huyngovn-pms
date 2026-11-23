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
    comment: 'Định danh duy nhất của bản ghi BudgetRelease.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetRelease.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường poBudgetCommitmentId.',
    name: 'po_budget_commitment_id',
    type: 'uuid',
  })
  poBudgetCommitmentId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường budgetAccountId.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Giá trị của trường amount trong bản ghi BudgetRelease.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị của trường reason trong bản ghi BudgetRelease.',
    type: 'varchar',
    length: 256,
  })
  reason!: string;

  @Column({
    comment: 'Giá trị của trường idempotencyKey trong bản ghi BudgetRelease.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetRelease.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
