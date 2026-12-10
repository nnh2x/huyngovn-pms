import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type AiToolExecutionStatus = 'running' | 'completed' | 'failed';

@Entity({ name: 'ai_tool_executions' })
@Index(['tenantId', 'runId', 'createdAt'])
export class AiToolExecution {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một lần thực thi công cụ AI.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu bản ghi thực thi (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Lượt chạy agent thuộc lần thực thi.',
    name: 'run_id',
    type: 'uuid',
  })
  runId!: string;

  @Column({
    comment: 'Tên công cụ đã thực thi.',
    name: 'tool_name',
    type: 'varchar',
    length: 128,
  })
  toolName!: string;

  @Column({
    comment: 'Trạng thái thực thi công cụ.',
    type: 'varchar',
    length: 16,
    default: 'running',
  })
  status!: AiToolExecutionStatus;

  @Column({
    comment: 'Thời lượng thực thi công cụ (mili giây).',
    name: 'duration_ms',
    type: 'int',
    nullable: true,
  })
  durationMs!: number | null;

  @Column({
    comment:
      'Tóm tắt đối số công cụ đã lược bỏ dữ liệu nhạy cảm (chỉ gồm tên trường và định danh thực thể).',
    name: 'input_summary',
    type: 'text',
    nullable: true,
  })
  inputSummary!: string | null;

  @Column({
    comment: 'Thông điệp lỗi của lần thực thi (nếu thất bại).',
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
}
