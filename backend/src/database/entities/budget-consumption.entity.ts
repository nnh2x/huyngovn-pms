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
    comment: 'Định danh duy nhất của ghi nhận sử dụng ngân sách.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của ghi nhận sử dụng ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh cam kết ngân sách đơn mua hàng của ghi nhận sử dụng ngân sách.',
    name: 'po_budget_commitment_id',
    type: 'uuid',
  })
  poBudgetCommitmentId!: string;

  @Column({
    comment: 'Định danh tài khoản ngân sách của ghi nhận sử dụng ngân sách.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Loại nghiệp vụ dùng để xác định cách xử lý bản ghi.',
    type: 'varchar',
    length: 16,
  })
  kind!: BudgetConsumptionKind;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Mã tham chiếu chứng từ nguồn làm phát sinh sử dụng ngân sách.',
    name: 'source_reference',
    type: 'varchar',
    length: 128,
  })
  sourceReference!: string;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo ghi nhận sử dụng ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
