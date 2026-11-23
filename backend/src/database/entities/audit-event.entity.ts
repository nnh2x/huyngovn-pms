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
    comment: 'Định danh duy nhất của sự kiện nhật ký kiểm toán.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của sự kiện nhật ký kiểm toán.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Index()
  @Column({
    comment:
      'Định danh người dùng thực hiện sự kiện của sự kiện nhật ký kiểm toán.',
    name: 'actor_user_id',
    type: 'uuid',
    nullable: true,
  })
  actorUserId!: string | null;

  @Column({
    comment: 'Hành động nghiệp vụ đã được ghi vào nhật ký kiểm toán.',
    type: 'varchar',
    length: 64,
  })
  action!: string;

  @Column({
    comment: 'Loại tài nguyên bị tác động bởi sự kiện kiểm toán.',
    name: 'resource_type',
    type: 'varchar',
    length: 64,
  })
  resourceType!: string;

  @Column({
    comment: 'Định danh tài nguyên bị tác động của sự kiện nhật ký kiểm toán.',
    name: 'resource_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  resourceId!: string | null;

  @Column({
    comment: 'Dữ liệu bổ sung có cấu trúc phục vụ truy vết sự kiện.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sự kiện nhật ký kiểm toán.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
