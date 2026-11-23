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
    comment: 'Định danh duy nhất của bản ghi PrBudgetReservation.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PrBudgetReservation.',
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
    comment: 'Giá trị của trường amount trong bản ghi PrBudgetReservation.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment:
      'Giá trị của trường committedAmount trong bản ghi PrBudgetReservation.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  committedAmount!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi PrBudgetReservation.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: PrBudgetReservationStatus;

  @Column({
    comment:
      'Giá trị của trường lineVersion trong bản ghi PrBudgetReservation.',
    name: 'line_version',
    type: 'int',
  })
  lineVersion!: number;

  @Column({
    comment:
      'Giá trị của trường releaseReason trong bản ghi PrBudgetReservation.',
    name: 'release_reason',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  releaseReason!: PrBudgetReleaseReason | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường releasedAt.',
    name: 'released_at',
    type: timestampColumnType,
    nullable: true,
  })
  releasedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PrBudgetReservation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PrBudgetReservation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
