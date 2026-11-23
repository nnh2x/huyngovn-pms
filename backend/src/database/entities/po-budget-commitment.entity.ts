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
    comment: 'Định danh duy nhất của po budget commitment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu po budget commitment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase requisition liên quan.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment: 'Định danh purchase requisition line liên quan.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Định danh budget account liên quan.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Giá trị purchase order reference của po budget commitment.',
    name: 'purchase_order_reference',
    type: 'varchar',
    length: 64,
  })
  purchaseOrderReference!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
    nullable: true,
  })
  purchaseOrderId!: string | null;

  @Column({
    comment: 'Giá trị amount của po budget commitment.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị consumed amount của po budget commitment.',
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    comment: 'Giá trị released amount của po budget commitment.',
    name: 'released_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  releasedAmount!: string;

  @Column({
    comment: 'Giá trị reserved amount applied của po budget commitment.',
    name: 'reserved_amount_applied',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedAmountApplied!: string;

  @Column({
    comment: 'Giá trị idempotency key của po budget commitment.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo po budget commitment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
