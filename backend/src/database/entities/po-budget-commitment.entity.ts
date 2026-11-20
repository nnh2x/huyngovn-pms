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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_requisition_id', type: 'uuid' })
  purchaseRequisitionId!: string;

  @Column({ name: 'purchase_requisition_line_id', type: 'uuid' })
  purchaseRequisitionLineId!: string;

  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @Column({ name: 'purchase_order_reference', type: 'varchar', length: 64 })
  purchaseOrderReference!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid', nullable: true })
  purchaseOrderId!: string | null;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount!: string;

  @Column({
    name: 'consumed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  consumedAmount!: string;

  @Column({
    name: 'released_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  releasedAmount!: string;

  @Column({
    name: 'reserved_amount_applied',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  reservedAmountApplied!: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
