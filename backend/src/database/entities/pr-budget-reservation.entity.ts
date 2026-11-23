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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của pr budget reservation.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu pr budget reservation.',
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
    comment: 'Giá trị amount của pr budget reservation.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị committed amount của pr budget reservation.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({
    comment: 'Trạng thái hiện tại của pr budget reservation.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: PrBudgetReservationStatus;

  @Column({
    comment: 'Giá trị line version của pr budget reservation.',
    name: 'line_version',
    type: 'int',
  })
  lineVersion!: number;

  @Column({
    comment: 'Giá trị release reason của pr budget reservation.',
    name: 'release_reason',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  releaseReason!: PrBudgetReleaseReason | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác released trên pr budget reservation.',
    name: 'released_at',
    type: timestampColumnType,
    nullable: true,
  })
  releasedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo pr budget reservation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật pr budget reservation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
