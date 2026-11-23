import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BudgetConsumptionKind = 'consume' | 'reverse';

@Entity({ name: 'budget_consumptions' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class BudgetConsumption {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi BudgetConsumption.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi BudgetConsumption.',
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
    comment: 'Giá trị của trường kind trong bản ghi BudgetConsumption.',
    type: 'varchar',
    length: 16,
  })
  kind!: BudgetConsumptionKind;

  @Column({
    comment: 'Giá trị của trường amount trong bản ghi BudgetConsumption.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment:
      'Giá trị của trường sourceReference trong bản ghi BudgetConsumption.',
    name: 'source_reference',
    type: 'varchar',
    length: 128,
  })
  sourceReference!: string;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi BudgetConsumption.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BudgetConsumption.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
