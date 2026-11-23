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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của approval workflow definition.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu approval workflow definition.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị document type của approval workflow definition.',
    name: 'document_type',
    type: 'varchar',
    length: 32,
  })
  documentType!: ApprovalDocumentType;

  @Column({
    comment: 'Giá trị name của approval workflow definition.',
    type: 'varchar',
    length: 128,
  })
  name!: string;

  @Column({
    comment: 'Giá trị version của approval workflow definition.',
    type: 'int',
  })
  version!: number;

  @Column({
    comment: 'Trạng thái hiện tại của approval workflow definition.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: ApprovalWorkflowDefinitionStatus;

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
    comment: 'Giá trị min amount của approval workflow definition.',
    name: 'min_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  minAmount!: string | null;

  @Column({
    comment: 'Giá trị max amount của approval workflow definition.',
    name: 'max_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  maxAmount!: string | null;

  @Column({
    comment: 'Định danh predecessor definition liên quan.',
    name: 'predecessor_definition_id',
    type: 'uuid',
    nullable: true,
  })
  predecessorDefinitionId!: string | null;

  @OneToMany(() => ApprovalWorkflowStep, (step) => step.definition)
  steps!: ApprovalWorkflowStep[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo approval workflow definition.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật approval workflow definition gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
