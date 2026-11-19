import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PrBudgetReservationStatus = 'active' | 'released';
export type PrBudgetReleaseReason =
  'cancel' | 'recall' | 'reject' | 'adjust' | 'submit' | 'commit';

@Entity({ name: 'pr_budget_reservations' })
@Index(['purchaseRequisitionLineId'], {
  unique: true,
  where: "status = 'active'",
})
export class PrBudgetReservation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_requisition_id', type: 'uuid' })
  purchaseRequisitionId!: string;

  @Column({ name: 'purchase_requisition_line_id', type: 'uuid' })
  purchaseRequisitionLineId!: string;

  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount!: string;

  @Column({
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({ type: 'varchar', length: 16, default: 'active' })
  status!: PrBudgetReservationStatus;

  @Column({ name: 'line_version', type: 'int' })
  lineVersion!: number;

  @Column({
    name: 'release_reason',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  releaseReason!: PrBudgetReleaseReason | null;

  @Column({ name: 'released_at', type: timestampColumnType, nullable: true })
  releasedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
