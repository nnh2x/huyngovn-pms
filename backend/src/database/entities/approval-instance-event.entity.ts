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
    comment: 'Định danh duy nhất của approval instance event.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu approval instance event.',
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
    comment: 'Định danh task liên quan.',
    name: 'task_id',
    type: 'uuid',
    nullable: true,
  })
  taskId!: string | null;

  @Column({
    comment: 'Giá trị action type của approval instance event.',
    name: 'action_type',
    type: 'varchar',
    length: 16,
  })
  actionType!: ApprovalActionType;

  @Column({
    comment: 'Định danh actor user liên quan.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Giá trị comment của approval instance event.',
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @Column({
    comment: 'Giá trị idempotency key của approval instance event.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Giá trị metadata của approval instance event.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo approval instance event.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
