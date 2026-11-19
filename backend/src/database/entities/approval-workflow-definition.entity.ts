import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { ApprovalWorkflowStep } from './approval-workflow-step.entity';

export type ApprovalDocumentType =
  | 'purchase_requisition'
  | 'purchase_order'
  | 'budget_adjustment'
  | 'cancellation';

export type ApprovalWorkflowDefinitionStatus = 'draft' | 'active' | 'retired';

@Entity({ name: 'approval_workflow_definitions' })
@Index(['tenantId', 'documentType', 'name', 'version'], { unique: true })
@Index(['tenantId', 'documentType', 'name', 'status'])
export class ApprovalWorkflowDefinition {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'document_type', type: 'varchar', length: 32 })
  documentType!: ApprovalDocumentType;

  @Column({ type: 'varchar', length: 128 })
  name!: string;

  @Column({ type: 'int' })
  version!: number;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: ApprovalWorkflowDefinitionStatus;

  @Column({ name: 'org_unit_id', type: 'uuid', nullable: true })
  orgUnitId!: string | null;

  @Column({ name: 'cost_center_id', type: 'uuid', nullable: true })
  costCenterId!: string | null;

  @Column({
    name: 'min_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  minAmount!: string | null;

  @Column({
    name: 'max_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  maxAmount!: string | null;

  @Column({ name: 'predecessor_definition_id', type: 'uuid', nullable: true })
  predecessorDefinitionId!: string | null;

  @OneToMany(() => ApprovalWorkflowStep, (step) => step.definition)
  steps!: ApprovalWorkflowStep[];

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
