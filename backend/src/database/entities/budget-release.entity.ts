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
    comment: 'Định danh duy nhất của ghi nhận giải phóng ngân sách.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của ghi nhận giải phóng ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh cam kết ngân sách đơn mua hàng của ghi nhận giải phóng ngân sách.',
    name: 'po_budget_commitment_id',
    type: 'uuid',
  })
  poBudgetCommitmentId!: string;

  @Column({
    comment: 'Định danh tài khoản ngân sách của ghi nhận giải phóng ngân sách.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Lý do người dùng thực hiện nghiệp vụ này.',
    type: 'varchar',
    length: 256,
  })
  reason!: string;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo ghi nhận giải phóng ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
