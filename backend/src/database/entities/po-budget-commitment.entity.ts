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
    comment: 'Định danh duy nhất của bản ghi PoBudgetCommitment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PoBudgetCommitment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseRequisitionId.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseRequisitionLineId.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường budgetAccountId.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment:
      'Giá trị của trường purchaseOrderReference trong bản ghi PoBudgetCommitment.',
    name: 'purchase_order_reference',
    type: 'varchar',
    length: 64,
  })
  purchaseOrderReference!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
    nullable: true,
  })
  purchaseOrderId!: string | null;

  @Column({
    comment: 'Giá trị của trường amount trong bản ghi PoBudgetCommitment.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment:
      'Giá trị của trường consumedAmount trong bản ghi PoBudgetCommitment.',
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    comment:
      'Giá trị của trường releasedAmount trong bản ghi PoBudgetCommitment.',
    name: 'released_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  releasedAmount!: string;

  @Column({
    comment:
      'Giá trị của trường reservedAmountApplied trong bản ghi PoBudgetCommitment.',
    name: 'reserved_amount_applied',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedAmountApplied!: string;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi PoBudgetCommitment.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PoBudgetCommitment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
