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
    comment: 'Định danh duy nhất của bước trong quy trình phê duyệt.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của bước trong quy trình phê duyệt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh định nghĩa quy trình phê duyệt của bước trong quy trình phê duyệt.',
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
    comment: 'Số thứ tự của bước trong quy trình phê duyệt.',
    name: 'step_index',
    type: 'int',
  })
  stepIndex!: number;

  @Column({
    comment: 'Vai trò được phép xử lý bước phê duyệt.',
    name: 'approver_role',
    type: 'varchar',
    length: 64,
  })
  approverRole!: string;

  @Column({
    comment:
      'Người dùng được chỉ định duyệt bước này; null nghĩa là duyệt theo vai trò.',
    name: 'approver_user_id',
    type: 'uuid',
    nullable: true,
  })
  approverUserId!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bước trong quy trình phê duyệt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
