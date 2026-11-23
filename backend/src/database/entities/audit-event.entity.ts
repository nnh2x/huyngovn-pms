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
    comment: 'Định danh duy nhất của bản ghi AuditEvent.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi AuditEvent.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Index()
  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường actorUserId.',
    name: 'actor_user_id',
    type: 'uuid',
    nullable: true,
  })
  actorUserId!: string | null;

  @Column({
    comment: 'Giá trị của trường action trong bản ghi AuditEvent.',
    type: 'varchar',
    length: 64,
  })
  action!: string;

  @Column({
    comment: 'Giá trị của trường resourceType trong bản ghi AuditEvent.',
    name: 'resource_type',
    type: 'varchar',
    length: 64,
  })
  resourceType!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường resourceId.',
    name: 'resource_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  resourceId!: string | null;

  @Column({
    comment: 'Giá trị của trường metadata trong bản ghi AuditEvent.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi AuditEvent.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
