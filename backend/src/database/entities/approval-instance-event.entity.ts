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
    comment: 'Định danh duy nhất của sự kiện phê duyệt.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của sự kiện phê duyệt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh phiên phê duyệt của sự kiện phê duyệt.',
    name: 'instance_id',
    type: 'uuid',
  })
  instanceId!: string;

  @Column({
    comment: 'Định danh nhiệm vụ phê duyệt của sự kiện phê duyệt.',
    name: 'task_id',
    type: 'uuid',
    nullable: true,
  })
  taskId!: string | null;

  @Column({
    comment: 'Loại hành động được thực hiện trong quy trình phê duyệt.',
    name: 'action_type',
    type: 'varchar',
    length: 16,
  })
  actionType!: ApprovalActionType;

  @Column({
    comment: 'Định danh người dùng thực hiện sự kiện của sự kiện phê duyệt.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Ý kiến hoặc ghi chú của người xử lý phê duyệt.',
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Dữ liệu bổ sung có cấu trúc phục vụ truy vết sự kiện.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sự kiện phê duyệt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
