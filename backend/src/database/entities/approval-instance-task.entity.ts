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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'instance_id', type: 'uuid' })
  instanceId!: string;

  @Column({ name: 'step_index', type: 'int' })
  stepIndex!: number;

  @Column({ name: 'approver_role', type: 'varchar', length: 64 })
  approverRole!: string;

  @Column({
    name: 'delegated_to_role',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  delegatedToRole!: string | null;

  @Column({ type: 'varchar', length: 16, default: 'waiting' })
  status!: ApprovalTaskStatus;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column({ name: 'decided_by_user_id', type: 'uuid', nullable: true })
  decidedByUserId!: string | null;

  @Column({ name: 'decided_at', type: timestampColumnType, nullable: true })
  decidedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
