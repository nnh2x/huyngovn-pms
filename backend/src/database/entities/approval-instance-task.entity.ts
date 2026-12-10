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
@Index(['instanceId', 'stepIndex', 'approverRole'], {
  unique: true,
  where: '"approver_user_id" IS NULL',
})
@Index(['instanceId', 'stepIndex', 'approverUserId'], {
  unique: true,
  where: '"approver_user_id" IS NOT NULL',
})
@Index(['tenantId', 'approverRole', 'status'])
@Index(['tenantId', 'approverUserId', 'status'])
export class ApprovalInstanceTask {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của nhiệm vụ phê duyệt.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của nhiệm vụ phê duyệt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh phiên phê duyệt của nhiệm vụ phê duyệt.',
    name: 'instance_id',
    type: 'uuid',
  })
  instanceId!: string;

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
      'Người dùng được giao nhiệm vụ duyệt cụ thể; null nghĩa là duyệt theo vai trò.',
    name: 'approver_user_id',
    type: 'uuid',
    nullable: true,
  })
  approverUserId!: string | null;

  @Column({
    comment: 'Vai trò nhận xử lý nhiệm vụ sau khi áp dụng ủy quyền phê duyệt.',
    name: 'delegated_to_role',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  delegatedToRole!: string | null;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của nhiệm vụ phê duyệt.',
    type: 'varchar',
    length: 16,
    default: 'waiting',
  })
  status!: ApprovalTaskStatus;

  @Column({
    comment: 'Ý kiến hoặc ghi chú của người xử lý phê duyệt.',
    type: 'text',
    nullable: true,
  })
  comment!: string | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác ra quyết định trên nhiệm vụ phê duyệt.',
    name: 'decided_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  decidedByUserId!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác ra quyết định đối với nhiệm vụ phê duyệt.',
    name: 'decided_at',
    type: timestampColumnType,
    nullable: true,
  })
  decidedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo nhiệm vụ phê duyệt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật nhiệm vụ phê duyệt gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
