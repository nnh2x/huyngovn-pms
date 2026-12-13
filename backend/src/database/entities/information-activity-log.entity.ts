import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_activity_logs' })
@Index(['tenantId', 'entityType', 'entityId', 'createdAt'])
export class InformationActivityLog {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi.',
  })
  id!: string;
  @Index()
  @Column({
    comment: 'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;
  @Column({
    comment:
      'Loại đối tượng ghi lịch sử (information_template, information_request, information_response…).',
    name: 'entity_type',
    type: 'varchar',
    length: 64,
  })
  entityType!: string;
  @Column({
    comment: 'Định danh đối tượng ghi lịch sử.',
    name: 'entity_id',
    type: 'uuid',
  })
  entityId!: string;
  @Column({
    comment:
      'Hành động nghiệp vụ (created, published, submitted, request_revision…).',
    type: 'varchar',
    length: 64,
  })
  action!: string;
  @Column({
    comment: 'Người dùng thực hiện hành động.',
    name: 'actor_id',
    type: 'uuid',
    nullable: true,
  })
  actorId!: string | null;
  @Column({
    comment: 'Dữ liệu mở rộng dạng JSON của bản ghi.',
    type: 'simple-json',
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
