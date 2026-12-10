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
import { Tenant } from './tenant.entity';

export type TenantSeedRunStatus =
  'pending' | 'running' | 'completed' | 'failed' | 'blocked';

/**
 * One recorded seeding run for a tenant. The unique
 * (tenant, seedKey, seedVersion) row makes seeding idempotent: a given
 * seed version runs at most once per tenant.
 */
@Entity({ name: 'tenant_seed_runs' })
@Index(['tenantId', 'seedKey', 'seedVersion'], { unique: true })
export class TenantSeedRun {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một lượt chạy dữ liệu mẫu.',
  })
  id!: string;

  @Column({
    comment: 'Tenant được nạp dữ liệu mẫu vào.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @Column({
    comment:
      'Định danh bộ dữ liệu mẫu (ví dụ kịch bản FMCG) để chống chạy trùng.',
    name: 'seed_key',
    type: 'varchar',
    length: 64,
  })
  seedKey!: string;

  @Column({
    comment: 'Phiên bản của bộ dữ liệu mẫu; tăng khi nội dung seed thay đổi.',
    name: 'seed_version',
    type: 'int',
    default: 1,
  })
  seedVersion!: number;

  @Column({
    comment: 'Tên kịch bản dữ liệu mẫu của lượt chạy này.',
    type: 'varchar',
    length: 64,
  })
  scenario!: string;

  @Column({
    comment:
      'Trạng thái lượt chạy seed: pending → running → completed/failed/blocked.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: TenantSeedRunStatus;

  @Column({
    comment: 'Mã tương quan để tra cứu toàn bộ nhật ký của lượt seed này.',
    name: 'correlation_id',
    type: 'varchar',
    length: 64,
  })
  correlationId!: string;

  @Column({
    comment:
      'Báo cáo kết quả seed dạng JSON (số bản ghi đã tạo, cảnh báo, lỗi nếu có).',
    type: 'simple-json',
    nullable: true,
  })
  report!: Record<string, unknown> | null;

  @Column({
    comment: 'Thời điểm bắt đầu chạy seed (trống khi chưa bắt đầu).',
    name: 'started_at',
    type: timestampColumnType,
    nullable: true,
  })
  startedAt!: Date | null;

  @Column({
    comment: 'Thời điểm lượt seed kết thúc (thành công hay thất bại).',
    name: 'completed_at',
    type: timestampColumnType,
    nullable: true,
  })
  completedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi lượt chạy seed.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật lượt chạy seed gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
