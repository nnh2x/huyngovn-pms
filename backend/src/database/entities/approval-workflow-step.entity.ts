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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'definition_id', type: 'uuid' })
  definitionId!: string;

  @ManyToOne(() => ApprovalWorkflowDefinition, (def) => def.steps, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'definition_id' })
  definition!: ApprovalWorkflowDefinition;

  @Column({ name: 'step_index', type: 'int' })
  stepIndex!: number;

  @Column({ name: 'approver_role', type: 'varchar', length: 64 })
  approverRole!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
