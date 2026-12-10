import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type AiAgentRunStatus =
  'running' | 'completed' | 'failed' | 'cancelled' | 'partial';

@Entity({ name: 'ai_agent_runs' })
@Index(['tenantId', 'conversationId', 'createdAt'])
@Index(['correlationId'], { unique: true })
export class AiAgentRun {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một lượt chạy agent.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Mã tương quan truy vết duy nhất của lượt chạy.',
    name: 'correlation_id',
    type: 'varchar',
    length: 64,
  })
  correlationId!: string;

  @Column({
    comment: 'Tenant sở hữu lượt chạy (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Phiên hội thoại thuộc lượt chạy.',
    name: 'conversation_id',
    type: 'uuid',
  })
  conversationId!: string;

  @Column({
    comment: 'Người dùng khởi chạy agent.',
    name: 'user_id',
    type: 'uuid',
    nullable: true,
  })
  userId!: string | null;

  @Column({
    comment: 'Trạng thái lượt chạy agent.',
    type: 'varchar',
    length: 16,
    default: 'running',
  })
  status!: AiAgentRunStatus;

  @Column({
    comment: 'Nhà cung cấp AI đã cấu hình khi chạy.',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  provider!: string | null;

  @Column({
    comment: 'Mô hình AI đã dùng khi chạy.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  model!: string | null;

  @Column({
    comment: 'Số token đầu vào tích lũy của lượt chạy.',
    name: 'prompt_tokens',
    type: 'int',
    nullable: true,
  })
  promptTokens!: number | null;

  @Column({
    comment: 'Số token đầu ra tích lũy của lượt chạy.',
    name: 'completion_tokens',
    type: 'int',
    nullable: true,
  })
  completionTokens!: number | null;

  @Column({
    comment: 'Thời lượng thực thi của lượt chạy (mili giây).',
    name: 'duration_ms',
    type: 'int',
    nullable: true,
  })
  durationMs!: number | null;

  @Column({
    comment: 'Thông điệp lỗi của lượt chạy (nếu thất bại).',
    type: 'text',
    nullable: true,
  })
  error!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
