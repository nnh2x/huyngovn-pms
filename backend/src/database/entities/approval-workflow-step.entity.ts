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
    comment: 'Định danh duy nhất của approval workflow step.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu approval workflow step.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh definition liên quan.',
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
    comment: 'Giá trị step index của approval workflow step.',
    name: 'step_index',
    type: 'int',
  })
  stepIndex!: number;

  @Column({
    comment: 'Giá trị approver role của approval workflow step.',
    name: 'approver_role',
    type: 'varchar',
    length: 64,
  })
  approverRole!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo approval workflow step.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
