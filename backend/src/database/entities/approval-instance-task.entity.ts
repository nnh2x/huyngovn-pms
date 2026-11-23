import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type ApprovalTaskStatus =
  'waiting' | 'pending' | 'approved' | 'rejected' | 'skipped';

@Entity({ name: 'approval_instance_tasks' })
@Index(['instanceId', 'stepIndex', 'approverRole'], { unique: true })
@Index(['tenantId', 'approverRole', 'status'])
export class ApprovalInstanceTask {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của approval instance task.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu approval instance task.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh instance liên quan.',
    name: 'instance_id',
    type: 'uuid',
  })
  instanceId!: string;

  @Column({
    comment: 'Giá trị step index của approval instance task.',
    name: 'step_index',
    type: 'int',
  })
  stepIndex!: number;

  @Column({
    comment: 'Giá trị approver role của approval instance task.',
    name: 'approver_role',
    type: 'varchar',
    length: 64,
  })
  approverRole!: string;

  @Column({
    comment: 'Giá trị delegated to role của approval instance task.',
    name: 'delegated_to_role',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  delegatedToRole!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của approval instance task.',
    type: 'varchar',
    length: 16,
    default: 'waiting',
  })
  status!: ApprovalTaskStatus;

  @Column({
    comment: 'Giá trị comment của approval instance task.',
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác decided trên approval instance task.',
    name: 'decided_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  decidedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác decided trên approval instance task.',
    name: 'decided_at',
    type: timestampColumnType,
    nullable: true,
  })
  decidedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo approval instance task.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật approval instance task gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
