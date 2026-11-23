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
    comment: 'Định danh duy nhất của bản ghi PurchaseRequisition.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseRequisition.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Giá trị của trường documentNumber trong bản ghi PurchaseRequisition.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi PurchaseRequisition.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: PurchaseRequisitionStatus;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường fiscalPeriodId.',
    name: 'fiscal_period_id',
    type: 'uuid',
  })
  fiscalPeriodId!: string;

  @Column({
    comment: 'Giá trị của trường title trong bản ghi PurchaseRequisition.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  title!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường orgUnitId.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment:
      'Giá trị của trường neededByDate trong bản ghi PurchaseRequisition.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment: 'Giá trị của trường notes trong bản ghi PurchaseRequisition.',
    type: 'text',
    nullable: true,
  })
  notes!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường approvalInstanceId.',
    name: 'approval_instance_id',
    type: 'uuid',
    nullable: true,
  })
  approvalInstanceId!: string | null;

  @Column({
    comment:
      'Giá trị của trường approvalStatus trong bản ghi PurchaseRequisition.',
    name: 'approval_status',
    type: 'varchar',
    length: 24,
    default: 'none',
  })
  approvalStatus!: PurchaseRequisitionApprovalStatus;

  @Column({
    comment:
      'Giá trị của trường revisionNumber trong bản ghi PurchaseRequisition.',
    name: 'revision_number',
    type: 'int',
    default: 1,
  })
  revisionNumber!: number;

  @Column({
    comment:
      'Giá trị của trường submitIdempotencyKey trong bản ghi PurchaseRequisition.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Giá trị của trường lineVersion trong bản ghi PurchaseRequisition.',
    name: 'line_version',
    type: 'int',
    default: 1,
  })
  lineVersion!: number;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseRequisition.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PurchaseRequisition gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
