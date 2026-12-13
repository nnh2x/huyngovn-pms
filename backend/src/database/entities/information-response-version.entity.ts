import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_response_versions' })
@Index(['responseId', 'versionNumber'], { unique: true })
export class InformationResponseVersion {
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
    comment: 'Phản hồi chứa phiên bản đã nộp này.',
    name: 'response_id',
    type: 'uuid',
  })
  responseId!: string;
  @Column({
    comment: 'Số thứ tự phiên bản đã nộp (duy nhất cùng response_id).',
    name: 'version_number',
    type: 'integer',
  })
  versionNumber!: number;
  @Column({
    comment:
      'Toàn bộ câu trả lời đã nộp của phiên bản này (bất biến) dạng JSONB.',
    type: 'simple-json',
  })
  answers!: Record<string, unknown>;
  @Column({
    comment: 'Điểm số tại thời điểm nộp (auto/manual) dạng JSON.',
    type: 'simple-json',
    nullable: true,
  })
  scores!: Record<string, unknown> | null;
  @Column({
    comment: 'Lý do thay đổi ghi chú khi nộp lại (nếu có).',
    name: 'change_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  changeReason!: string | null;
  @Column({
    comment: 'Người nộp phiên bản này.',
    name: 'submitted_by',
    type: 'uuid',
  })
  submittedBy!: string;
  @Column({
    comment: 'Thời điểm nộp phiên bản này.',
    name: 'submitted_at',
    type: timestampColumnType,
  })
  submittedAt!: Date;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
