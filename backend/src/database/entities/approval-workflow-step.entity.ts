import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { ApprovalWorkflowDefinition } from './approval-workflow-definition.entity';

@Entity({ name: 'approval_workflow_steps' })
@Index(['definitionId', 'stepIndex', 'approverRole'])
export class ApprovalWorkflowStep {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi ApprovalWorkflowStep.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ApprovalWorkflowStep.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường definitionId.',
    name: 'definition_id',
    type: 'uuid',
  })
  definitionId!: string;

  @ManyToOne(() => ApprovalWorkflowDefinition, (def) => def.steps, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'definition_id' })
  definition!: ApprovalWorkflowDefinition;

  @Column({
    comment: 'Giá trị của trường stepIndex trong bản ghi ApprovalWorkflowStep.',
    name: 'step_index',
    type: 'int',
  })
  stepIndex!: number;

  @Column({
    comment:
      'Giá trị của trường approverRole trong bản ghi ApprovalWorkflowStep.',
    name: 'approver_role',
    type: 'varchar',
    length: 64,
  })
  approverRole!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ApprovalWorkflowStep.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
