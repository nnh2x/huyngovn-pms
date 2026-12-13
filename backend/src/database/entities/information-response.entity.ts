import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationResponseStatus =
  | 'pending'
  | 'draft'
  | 'submitted'
  | 'revision_required'
  | 'accepted'
  | 'rejected';

@Entity({ name: 'information_responses' })
@Index(['assignmentId'], { unique: true })
export class InformationResponse {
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
    comment:
      'Assignment mà phản hồi trả lời (null đối với phản hồi báo giá theo yêu cầu RFQ).',
    name: 'assignment_id',
    type: 'uuid',
    nullable: true,
  })
  assignmentId!: string | null;
  @Index()
  @Column({
    comment:
      'Yêu cầu của phản hồi (null đối với phản hồi báo giá theo yêu cầu RFQ).',
    name: 'request_id',
    type: 'uuid',
    nullable: true,
  })
  requestId!: string | null;
  @Index()
  @Column({
    comment: 'Phiên bản biểu mẫu mà phản hồi trả lời.',
    name: 'template_version_id',
    type: 'uuid',
  })
  templateVersionId!: string;
  @Column({
    comment: 'Trạng thái xử lý hiện tại của bản ghi.',
    type: 'varchar',
    length: 24,
    default: 'draft',
  })
  status!: InformationResponseStatus;
  // Working answers (draft/revision). Immutable submitted snapshots live in versions.
  @Column({
    comment:
      'Câu trả lời đang làm việc (draft/revision) dạng JSONB; bản đã nộp bất biến nằm ở response_versions.',
    type: 'simple-json',
    default: '{}',
  })
  answers!: Record<string, unknown>;
  @Column({
    comment: 'Phiên bản đã nộp gần nhất.',
    name: 'current_version_id',
    type: 'uuid',
    nullable: true,
  })
  currentVersionId!: string | null;
  @Column({
    comment: 'Số phiên bản đã nộp gần nhất (0 = chưa nộp).',
    name: 'current_version_number',
    type: 'integer',
    default: 0,
  })
  currentVersionNumber!: number;
  @Column({
    comment:
      'Phiên bản đồng thời lạc quan để chống ghi đè khi autosave/submit đồng thời.',
    name: 'row_version',
    type: 'integer',
    default: 1,
  })
  rowVersion!: number;
  @Column({
    comment:
      'Điểm tự động theo field (fieldScore/maxScore) tính tại thời điểm nộp.',
    name: 'auto_scores',
    type: 'simple-json',
    nullable: true,
  })
  autoScores!: Record<string, unknown> | null;
  @Column({
    comment: 'Điểm thủ công do reviewer chấm theo field.',
    name: 'manual_scores',
    type: 'simple-json',
    nullable: true,
  })
  manualScores!: Record<string, unknown> | null;
  @Column({
    comment: 'Tổng điểm hiện tại (tự động + thủ công).',
    name: 'total_score',
    type: 'decimal',
    precision: 12,
    scale: 4,
    nullable: true,
  })
  totalScore!: string | null;
  @Column({
    comment: 'Người nộp phản hồi.',
    name: 'submitted_by',
    type: 'uuid',
    nullable: true,
  })
  submittedBy!: string | null;
  @Column({
    comment: 'Thời điểm nộp gần nhất.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;
  @Column({
    comment: 'Reviewer đánh giá gần nhất.',
    name: 'reviewed_by',
    type: 'uuid',
    nullable: true,
  })
  reviewedBy!: string | null;
  @Column({
    comment: 'Thời điểm đánh giá gần nhất.',
    name: 'reviewed_at',
    type: timestampColumnType,
    nullable: true,
  })
  reviewedAt!: Date | null;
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
