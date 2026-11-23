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
    comment: 'Định danh duy nhất của bản ghi ApprovalDelegation.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ApprovalDelegation.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường delegatorUserId.',
    name: 'delegator_user_id',
    type: 'uuid',
  })
  delegatorUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegator_user_id' })
  delegator!: User;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường delegateUserId.',
    name: 'delegate_user_id',
    type: 'uuid',
  })
  delegateUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegate_user_id' })
  delegate!: User;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường startsAt.',
    name: 'starts_at',
    type: timestampColumnType,
  })
  startsAt!: Date;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường endsAt.',
    name: 'ends_at',
    type: timestampColumnType,
  })
  endsAt!: Date;

  @Column({
    comment: 'Giá trị của trường scope trong bản ghi ApprovalDelegation.',
    type: 'varchar',
    length: 255,
    default: 'approval',
  })
  scope!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ApprovalDelegation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ApprovalDelegation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
