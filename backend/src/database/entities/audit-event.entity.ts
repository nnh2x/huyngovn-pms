import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'audit_events' })
export class AuditEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của audit event.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu audit event.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Index()
  @Column({
    comment: 'Định danh actor user liên quan.',
    name: 'actor_user_id',
    type: 'uuid',
    nullable: true,
  })
  actorUserId!: string | null;

  @Column({
    comment: 'Giá trị action của audit event.',
    type: 'varchar',
    length: 64,
  })
  action!: string;

  @Column({
    comment: 'Giá trị resource type của audit event.',
    name: 'resource_type',
    type: 'varchar',
    length: 64,
  })
  resourceType!: string;

  @Column({
    comment: 'Định danh resource liên quan.',
    name: 'resource_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  resourceId!: string | null;

  @Column({
    comment: 'Giá trị metadata của audit event.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo audit event.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
