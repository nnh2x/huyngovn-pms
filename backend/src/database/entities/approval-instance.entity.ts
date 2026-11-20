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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'document_type', type: 'varchar', length: 32 })
  documentType!: ApprovalDocumentType;

  @Column({ name: 'document_id', type: 'uuid' })
  documentId!: string;

  @Column({ name: 'workflow_definition_id', type: 'uuid' })
  workflowDefinitionId!: string;

  @Column({ name: 'workflow_definition_version', type: 'int' })
  workflowDefinitionVersion!: number;

  @Column({ name: 'workflow_name', type: 'varchar', length: 128 })
  workflowName!: string;

  @Column({ type: 'varchar', length: 24, default: 'in_progress' })
  status!: ApprovalInstanceStatus;

  @Column({ name: 'current_step_index', type: 'int' })
  currentStepIndex!: number;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount!: string;

  @Column({ name: 'org_unit_id', type: 'uuid', nullable: true })
  orgUnitId!: string | null;

  @Column({ name: 'cost_center_id', type: 'uuid', nullable: true })
  costCenterId!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @Column({ name: 'requested_by_user_id', type: 'uuid' })
  requestedByUserId!: string;

  @Column({ name: 'completed_at', type: timestampColumnType, nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
