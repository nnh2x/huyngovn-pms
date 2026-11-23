import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type ApprovalActionType =
  'approve' | 'reject' | 'return' | 'recall' | 'delegate';

@Entity({ name: 'approval_instance_events' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['instanceId', 'createdAt'])
export class ApprovalInstanceEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi ApprovalInstanceEvent.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ApprovalInstanceEvent.',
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
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường taskId.',
    name: 'task_id',
    type: 'uuid',
    nullable: true,
  })
  taskId!: string | null;

  @Column({
    comment:
      'Giá trị của trường actionType trong bản ghi ApprovalInstanceEvent.',
    name: 'action_type',
    type: 'varchar',
    length: 16,
  })
  actionType!: ApprovalActionType;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường actorUserId.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Giá trị của trường comment trong bản ghi ApprovalInstanceEvent.',
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi ApprovalInstanceEvent.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Giá trị của trường metadata trong bản ghi ApprovalInstanceEvent.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ApprovalInstanceEvent.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
