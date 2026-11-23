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
    comment: 'Định danh duy nhất của bản ghi ApprovalInstanceTask.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ApprovalInstanceTask.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường instanceId.',
    name: 'instance_id',
    type: 'uuid',
  })
  instanceId!: string;

  @Column({
    comment: 'Giá trị của trường stepIndex trong bản ghi ApprovalInstanceTask.',
    name: 'step_index',
    type: 'int',
  })
  stepIndex!: number;

  @Column({
    comment:
      'Giá trị của trường approverRole trong bản ghi ApprovalInstanceTask.',
    name: 'approver_role',
    type: 'varchar',
    length: 64,
  })
  approverRole!: string;

  @Column({
    comment:
      'Giá trị của trường delegatedToRole trong bản ghi ApprovalInstanceTask.',
    name: 'delegated_to_role',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  delegatedToRole!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi ApprovalInstanceTask.',
    type: 'varchar',
    length: 16,
    default: 'waiting',
  })
  status!: ApprovalTaskStatus;

  @Column({
    comment: 'Giá trị của trường comment trong bản ghi ApprovalInstanceTask.',
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường decidedByUserId.',
    name: 'decided_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  decidedByUserId!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường decidedAt.',
    name: 'decided_at',
    type: timestampColumnType,
    nullable: true,
  })
  decidedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ApprovalInstanceTask.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ApprovalInstanceTask gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
