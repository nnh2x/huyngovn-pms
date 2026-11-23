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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của purchase requisition.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu purchase requisition.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị document number của purchase requisition.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của purchase requisition.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: PurchaseRequisitionStatus;

  @Column({
    comment: 'Định danh fiscal period liên quan.',
    name: 'fiscal_period_id',
    type: 'uuid',
  })
  fiscalPeriodId!: string;

  @Column({
    comment: 'Giá trị title của purchase requisition.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  title!: string | null;

  @Column({
    comment: 'Định danh org unit liên quan.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment: 'Giá trị needed by date của purchase requisition.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment: 'Giá trị notes của purchase requisition.',
    type: 'text',
    nullable: true,
  })
  notes!: string | null;

  @Column({
    comment: 'Định danh approval instance liên quan.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment: 'Giá trị approval status của purchase requisition.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseRequisitionApprovalStatus;

  @Column({
    comment: 'Giá trị revision number của purchase requisition.',
    name: 'revision_number',
    type: 'int',
    default: 1,
  })
  revisionNumber!: number;

  @Column({
    comment: 'Giá trị submit idempotency key của purchase requisition.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Giá trị line version của purchase requisition.',
    name: 'line_version',
    type: 'int',
    default: 1,
  })
  lineVersion!: number;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên purchase requisition.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase requisition.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật purchase requisition gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
