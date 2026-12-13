import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationCommentVisibility = 'internal' | 'respondent';

@Entity({ name: 'information_response_comments' })
export class InformationResponseComment {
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
    comment: 'Phản hồi chứa bình luận.',
    name: 'response_id',
    type: 'uuid',
  })
  responseId!: string;
  @Column({
    comment: 'Phiên bản liên quan của bình luận (nếu có).',
    name: 'response_version_id',
    type: 'uuid',
    nullable: true,
  })
  responseVersionId!: string | null;
  @Column({
    comment: 'Field được bình luận (null = bình luận tổng thể).',
    name: 'field_key',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  fieldKey!: string | null;
  @Column({ comment: 'Nội dung bình luận.', type: 'text' }) body!: string;
  @Column({
    comment:
      'Phạm vi hiển thị: internal (nội bộ) hoặc respondent (người trả lời thấy).',
    type: 'varchar',
    length: 16,
    default: 'internal',
  })
  visibility!: InformationCommentVisibility;
  @Column({ comment: 'Tác giả bình luận.', name: 'author_id', type: 'uuid' })
  authorId!: string;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
