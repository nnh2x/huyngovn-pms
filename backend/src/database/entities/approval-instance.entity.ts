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
    comment: 'Định danh duy nhất của approval instance.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu approval instance.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị document type của approval instance.',
    name: 'document_type',
    type: 'varchar',
    length: 32,
  })
  documentType!: ApprovalDocumentType;

  @Column({
    comment: 'Định danh document liên quan.',
    name: 'document_id',
    type: 'uuid',
  })
  documentId!: string;

  @Column({
    comment: 'Định danh workflow definition liên quan.',
    name: 'workflow_definition_id',
    type: 'uuid',
  })
  workflowDefinitionId!: string;

  @Column({
    comment: 'Giá trị workflow definition version của approval instance.',
    name: 'workflow_definition_version',
    type: 'int',
  })
  workflowDefinitionVersion!: number;

  @Column({
    comment: 'Giá trị workflow name của approval instance.',
    name: 'workflow_name',
    type: 'varchar',
    length: 128,
  })
  workflowName!: string;

  @Column({
    comment: 'Trạng thái hiện tại của approval instance.',
    type: 'varchar',
    length: 24,
    default: 'in_progress',
  })
  status!: ApprovalInstanceStatus;

  @Column({
    comment: 'Giá trị current step index của approval instance.',
    name: 'current_step_index',
    type: 'int',
  })
  currentStepIndex!: number;

  @Column({
    comment: 'Giá trị amount của approval instance.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Định danh org unit liên quan.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment: 'Định danh cost center liên quan.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment: 'Giá trị idempotency key của approval instance.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác requested trên approval instance.',
    name: 'requested_by_user_id',
    type: 'uuid',
  })
  requestedByUserId!: string;

  @Column({
    comment: 'Thời điểm diễn ra thao tác completed trên approval instance.',
    name: 'completed_at',
    type: timestampColumnType,
    nullable: true,
  })
  completedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo approval instance.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật approval instance gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
