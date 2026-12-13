import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationExportJobStatus =
  'queued' | 'processing' | 'completed' | 'failed';
export type InformationExportKind =
  | 'response'
  | 'all_responses'
  | 'comparison'
  | 'demand'
  | 'summary'
  | 'attachments';

@Entity({ name: 'information_export_jobs' })
@Index(['tenantId', 'createdAt'])
export class InformationExportJob {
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
  @Index()
  @Column({
    comment: 'Yêu cầu mà job xuất dữ liệu thuộc về.',
    name: 'request_id',
    type: 'uuid',
    nullable: true,
  })
  requestId!: string | null;
  @Column({
    comment:
      'Loại xuất: response, all_responses, comparison, demand, summary hoặc attachments.',
    name: 'job_type',
    type: 'varchar',
    length: 32,
  })
  jobType!: InformationExportKind;
  @Column({
    comment: 'Trạng thái xử lý hiện tại của bản ghi.',
    type: 'varchar',
    length: 16,
    default: 'queued',
  })
  status!: InformationExportJobStatus;
  @Column({
    comment: 'Phần trăm tiến độ hoàn thành (0–100).',
    type: 'integer',
    default: 0,
  })
  progress!: number;
  @Column({
    comment: 'Tổng số bản ghi dự kiến xử lý.',
    name: 'total_records',
    type: 'integer',
    default: 0,
  })
  totalRecords!: number;
  @Column({
    comment: 'Số bản ghi đã xử lý.',
    name: 'processed_records',
    type: 'integer',
    default: 0,
  })
  processedRecords!: number;
  @Column({
    comment: 'Số bản ghi xử lý thành công.',
    name: 'success_count',
    type: 'integer',
    default: 0,
  })
  successCount!: number;
  @Column({
    comment: 'Số bản ghi xử lý thất bại.',
    name: 'failed_count',
    type: 'integer',
    default: 0,
  })
  failedCount!: number;
  @Column({
    comment: 'Thông báo lỗi gần nhất khi job thất bại.',
    name: 'error_message',
    type: 'text',
    nullable: true,
  })
  errorMessage!: string | null;
  @Column({
    comment: 'Tham số xuất (responseId, groupBy…) dạng JSON.',
    type: 'simple-json',
    nullable: true,
  })
  params!: Record<string, unknown> | null;
  @Column({
    comment: 'Tên tệp kết quả xuất.',
    name: 'result_file_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  resultFileName!: string | null;
  @Column({
    comment: 'Khóa lưu trữ nội bộ của tệp kết quả (không expose ra ngoài).',
    name: 'result_storage_key',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  resultStorageKey!: string | null;
  @Column({
    comment: 'Định dạng nội dung của tệp kết quả.',
    name: 'result_mime_type',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  resultMimeType!: string | null;
  @Column({
    comment: 'Người yêu cầu xuất.',
    name: 'requested_by',
    type: 'uuid',
  })
  requestedBy!: string;
  @Column({
    comment: 'Thời điểm bắt đầu xử lý job.',
    name: 'started_at',
    type: timestampColumnType,
    nullable: true,
  })
  startedAt!: Date | null;
  @Column({
    comment: 'Thời điểm job hoàn tất/thất bại.',
    name: 'completed_at',
    type: timestampColumnType,
    nullable: true,
  })
  completedAt!: Date | null;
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
