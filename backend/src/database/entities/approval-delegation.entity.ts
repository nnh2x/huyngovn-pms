import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { User } from './user.entity';

@Entity({ name: 'approval_delegations' })
@Index(['tenantId', 'delegatorUserId', 'delegateUserId'])
export class ApprovalDelegation {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của ủy quyền phê duyệt.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của ủy quyền phê duyệt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh người ủy quyền của ủy quyền phê duyệt.',
    name: 'delegator_user_id',
    type: 'uuid',
  })
  delegatorUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegator_user_id' })
  delegator!: User;

  @Column({
    comment: 'Định danh người được ủy quyền của ủy quyền phê duyệt.',
    name: 'delegate_user_id',
    type: 'uuid',
  })
  delegateUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegate_user_id' })
  delegate!: User;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác bắt đầu hiệu lực đối với ủy quyền phê duyệt.',
    name: 'starts_at',
    type: timestampColumnType,
  })
  startsAt!: Date;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác kết thúc hiệu lực đối với ủy quyền phê duyệt.',
    name: 'ends_at',
    type: timestampColumnType,
  })
  endsAt!: Date;

  @Column({
    comment: 'Phạm vi nghiệp vụ mà việc ủy quyền phê duyệt được áp dụng.',
    type: 'varchar',
    length: 255,
    default: 'approval',
  })
  scope!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo ủy quyền phê duyệt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật ủy quyền phê duyệt gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
