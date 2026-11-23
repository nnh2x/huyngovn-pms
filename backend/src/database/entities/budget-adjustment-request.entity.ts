import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BudgetAdjustmentKind = 'increase' | 'decrease' | 'transfer';
export type BudgetAdjustmentStatus =
  'pending_approval' | 'approved' | 'rejected' | 'cancelled';

@Entity({ name: 'budget_adjustment_requests' })
@Index(['tenantId', 'idempotencyKey'], {
  unique: true,
  where: 'idempotency_key IS NOT NULL',
})
export class BudgetAdjustmentRequest {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của yêu cầu điều chỉnh ngân sách.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của yêu cầu điều chỉnh ngân sách.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Loại nghiệp vụ dùng để xác định cách xử lý bản ghi.',
    type: 'varchar',
    length: 16,
  })
  kind!: BudgetAdjustmentKind;

  @Column({
    comment:
      'Định danh tài khoản ngân sách nguồn của yêu cầu điều chỉnh ngân sách.',
    name: 'source_budget_account_id',
    type: 'uuid',
    nullable: true,
  })
  sourceBudgetAccountId!: string | null;

  @Column({
    comment:
      'Định danh tài khoản ngân sách đích của yêu cầu điều chỉnh ngân sách.',
    name: 'target_budget_account_id',
    type: 'uuid',
    nullable: true,
  })
  targetBudgetAccountId!: string | null;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của yêu cầu điều chỉnh ngân sách.',
    type: 'varchar',
    length: 24,
    default: 'pending_approval',
  })
  status!: BudgetAdjustmentStatus;

  @Column({
    comment: 'Lý do người dùng thực hiện nghiệp vụ này.',
    type: 'text',
    nullable: true,
  })
  reason!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác tạo mới trên yêu cầu điều chỉnh ngân sách.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment:
      'Người dùng thực hiện thao tác ra quyết định trên yêu cầu điều chỉnh ngân sách.',
    name: 'decided_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  decidedByUserId!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác ra quyết định đối với yêu cầu điều chỉnh ngân sách.',
    name: 'decided_at',
    type: timestampColumnType,
    nullable: true,
  })
  decidedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo yêu cầu điều chỉnh ngân sách.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật yêu cầu điều chỉnh ngân sách gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
