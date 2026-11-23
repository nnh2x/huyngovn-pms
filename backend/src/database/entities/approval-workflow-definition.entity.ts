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
    comment: 'Định danh duy nhất của bản ghi ApprovalWorkflowDefinition.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ApprovalWorkflowDefinition.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Giá trị của trường documentType trong bản ghi ApprovalWorkflowDefinition.',
    name: 'document_type',
    type: 'varchar',
    length: 32,
  })
  documentType!: ApprovalDocumentType;

  @Column({
    comment:
      'Giá trị của trường name trong bản ghi ApprovalWorkflowDefinition.',
    type: 'varchar',
    length: 128,
  })
  name!: string;

  @Column({
    comment:
      'Giá trị của trường version trong bản ghi ApprovalWorkflowDefinition.',
    type: 'int',
  })
  version!: number;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi ApprovalWorkflowDefinition.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: ApprovalWorkflowDefinitionStatus;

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
      'Giá trị của trường minAmount trong bản ghi ApprovalWorkflowDefinition.',
    name: 'min_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  minAmount!: string | null;

  @Column({
    comment:
      'Giá trị của trường maxAmount trong bản ghi ApprovalWorkflowDefinition.',
    name: 'max_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  maxAmount!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường predecessorDefinitionId.',
    name: 'predecessor_definition_id',
    type: 'uuid',
    nullable: true,
  })
  predecessorDefinitionId!: string | null;

  @OneToMany(() => ApprovalWorkflowStep, (step) => step.definition)
  steps!: ApprovalWorkflowStep[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ApprovalWorkflowDefinition.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ApprovalWorkflowDefinition gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
