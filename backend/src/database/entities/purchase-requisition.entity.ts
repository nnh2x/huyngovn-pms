import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PurchaseRequisitionStatus =
  | 'draft'
  | 'submitted'
  | 'pending_approval'
  | 'approved'
  | 'returned'
  | 'closed'
  | 'cancelled'
  | 'recalled'
  | 'rejected';

export type PurchaseRequisitionApprovalStatus =
  'none' | 'pending' | 'approved' | 'rejected' | 'returned';

@Entity({ name: 'purchase_requisitions' })
@Index(['tenantId', 'documentNumber'], { unique: true })
export class PurchaseRequisition {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 24, default: 'draft' })
  status!: PurchaseRequisitionStatus;

  @Column({ name: 'fiscal_period_id', type: 'uuid' })
  fiscalPeriodId!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  title!: string | null;

  @Column({ name: 'org_unit_id', type: 'uuid', nullable: true })
  orgUnitId!: string | null;

  @Column({ name: 'needed_by_date', type: 'date', nullable: true })
  neededByDate!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'approval_instance_id', type: 'uuid', nullable: true })
  approvalInstanceId!: string | null;

  @Column({
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseRequisitionApprovalStatus;

  @Column({ name: 'revision_number', type: 'int', default: 1 })
  revisionNumber!: number;

  @Column({
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({ name: 'line_version', type: 'int', default: 1 })
  lineVersion!: number;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
