import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationReviewAction =
  'accept' | 'reject' | 'request_revision' | 'score';

@Entity({ name: 'information_response_reviews' })
export class InformationResponseReview {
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
    comment: 'Phản hồi được đánh giá.',
    name: 'response_id',
    type: 'uuid',
  })
  responseId!: string;
  @Column({
    comment: 'Phiên bản đã nộp được đánh giá.',
    name: 'response_version_id',
    type: 'uuid',
    nullable: true,
  })
  responseVersionId!: string | null;
  @Column({
    comment: 'Hành động đánh giá: accept, reject, request_revision hoặc score.',
    type: 'varchar',
    length: 24,
  })
  action!: InformationReviewAction;
  @Column({
    comment: 'Nhận xét tổng thể/phản hồi gửi cho người trả lời.',
    name: 'overall_comment',
    type: 'text',
    nullable: true,
  })
  overallComment!: string | null;
  @Column({
    comment:
      'Nhận xét theo từng field (JSON array gồm fieldKey, body, visibility).',
    name: 'field_comments',
    type: 'simple-json',
    nullable: true,
  })
  fieldComments!: Array<Record<string, unknown>> | null;
  @Column({
    comment: 'Điểm thủ công reviewer chấm tại lượt đánh giá này (JSON).',
    type: 'simple-json',
    nullable: true,
  })
  scores!: Record<string, unknown> | null;
  @Column({
    comment: 'Các field yêu cầu sửa khi request_revision (JSON array).',
    name: 'revision_field_keys',
    type: 'simple-json',
    nullable: true,
  })
  revisionFieldKeys!: string[] | null;
  @Column({
    comment: 'Reviewer thực hiện đánh giá.',
    name: 'reviewer_id',
    type: 'uuid',
  })
  reviewerId!: string;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
