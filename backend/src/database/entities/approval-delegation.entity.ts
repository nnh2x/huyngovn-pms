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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'delegator_user_id', type: 'uuid' })
  delegatorUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegator_user_id' })
  delegator!: User;

  @Column({ name: 'delegate_user_id', type: 'uuid' })
  delegateUserId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'delegate_user_id' })
  delegate!: User;

  @Column({ name: 'starts_at', type: timestampColumnType })
  startsAt!: Date;

  @Column({ name: 'ends_at', type: timestampColumnType })
  endsAt!: Date;

  @Column({ type: 'varchar', length: 255, default: 'approval' })
  scope!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
