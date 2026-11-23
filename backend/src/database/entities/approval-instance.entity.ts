import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { ApprovalDocumentType } from './approval-workflow-definition.entity';

export type ApprovalInstanceStatus =
  'in_progress' | 'approved' | 'rejected' | 'cancelled' | 'returned';

@Entity({ name: 'approval_instances' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['tenantId', 'documentType', 'documentId'])
export class ApprovalInstance {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi ApprovalInstance.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ApprovalInstance.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường documentType trong bản ghi ApprovalInstance.',
    name: 'document_type',
    type: 'varchar',
    length: 32,
  })
  documentType!: ApprovalDocumentType;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường documentId.',
    name: 'document_id',
    type: 'uuid',
  })
  documentId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường workflowDefinitionId.',
    name: 'workflow_definition_id',
    type: 'uuid',
  })
  workflowDefinitionId!: string;

  @Column({
    comment:
      'Giá trị của trường workflowDefinitionVersion trong bản ghi ApprovalInstance.',
    name: 'workflow_definition_version',
    type: 'int',
  })
  workflowDefinitionVersion!: number;

  @Column({
    comment: 'Giá trị của trường workflowName trong bản ghi ApprovalInstance.',
    name: 'workflow_name',
    type: 'varchar',
    length: 128,
  })
  workflowName!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi ApprovalInstance.',
    type: 'varchar',
    length: 24,
    default: 'in_progress',
  })
  status!: ApprovalInstanceStatus;

  @Column({
    comment:
      'Giá trị của trường currentStepIndex trong bản ghi ApprovalInstance.',
    name: 'current_step_index',
    type: 'int',
  })
  currentStepIndex!: number;

  @Column({
    comment: 'Giá trị của trường amount trong bản ghi ApprovalInstance.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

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
      'Định danh bản ghi liên quan được tham chiếu bởi trường costCenterId.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi ApprovalInstance.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường requestedByUserId.',
    name: 'requested_by_user_id',
    type: 'uuid',
  })
  requestedByUserId!: string;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường completedAt.',
    name: 'completed_at',
    type: timestampColumnType,
    nullable: true,
  })
  completedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ApprovalInstance.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ApprovalInstance gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
