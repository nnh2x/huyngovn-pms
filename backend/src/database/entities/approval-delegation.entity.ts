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
    comment: 'Định danh duy nhất của approval delegation.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu approval delegation.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh delegator user liên quan.',
    name: 'delegator_user_id',
    type: 'uuid',
  })
  delegatorUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegator_user_id' })
  delegator!: User;

  @Column({
    comment: 'Định danh delegate user liên quan.',
    name: 'delegate_user_id',
    type: 'uuid',
  })
  delegateUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegate_user_id' })
  delegate!: User;

  @Column({
    comment: 'Thời điểm diễn ra thao tác starts trên approval delegation.',
    name: 'starts_at',
    type: timestampColumnType,
  })
  startsAt!: Date;

  @Column({
    comment: 'Thời điểm diễn ra thao tác ends trên approval delegation.',
    name: 'ends_at',
    type: timestampColumnType,
  })
  endsAt!: Date;

  @Column({
    comment: 'Giá trị scope của approval delegation.',
    type: 'varchar',
    length: 255,
    default: 'approval',
  })
  scope!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo approval delegation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật approval delegation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
