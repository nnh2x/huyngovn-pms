import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'po_budget_commitments' })
@Index(['tenantId', 'idempotencyKey', 'purchaseRequisitionLineId'], {
  unique: true,
})
export class PoBudgetCommitment {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của cam kết ngân sách cho đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của cam kết ngân sách cho đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh yêu cầu mua hàng của cam kết ngân sách cho đơn mua hàng.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment:
      'Định danh dòng yêu cầu mua hàng của cam kết ngân sách cho đơn mua hàng.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment:
      'Định danh tài khoản ngân sách của cam kết ngân sách cho đơn mua hàng.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Số tham chiếu đơn mua hàng được lưu cùng cam kết ngân sách.',
    name: 'purchase_order_reference',
    type: 'varchar',
    length: 64,
  })
  purchaseOrderReference!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của cam kết ngân sách cho đơn mua hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
    nullable: true,
  })
  purchaseOrderId!: string | null;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Số ngân sách đã thực tế sử dụng.',
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    comment: 'Số ngân sách được giải phóng khỏi cam kết.',
    name: 'released_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  releasedAmount!: string;

  @Column({
    comment:
      'Phần ngân sách giữ chỗ của PR đã được chuyển sang cam kết cho PO.',
    name: 'reserved_amount_applied',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedAmountApplied!: string;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo cam kết ngân sách cho đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
