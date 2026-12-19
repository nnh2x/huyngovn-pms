import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

/**
 * Relational projection of per-question guide files. The template version
 * schema JSON remains the source of truth for rendering; this table makes
 * guide files queryable/reusable (reporting, cleanup, cross-template
 * tooling) without parsing JSON. File bytes live on S3.
 */
@Entity({ name: 'information_field_guide_attachments' })
@Index(['versionId', 'fieldKey', 'storageKey'], { unique: true })
@Index(['tenantId', 'versionId'])
export class InformationFieldGuideAttachment {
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
    comment: 'Phiên bản biểu mẫu chứa trường có file hướng dẫn này.',
    name: 'version_id',
    type: 'uuid',
  })
  versionId!: string;

  @Column({
    comment: 'Khóa của trường câu hỏi mà file hướng dẫn thuộc về.',
    name: 'field_key',
    type: 'varchar',
    length: 64,
  })
  fieldKey!: string;

  @Column({
    comment:
      'Khóa lưu trữ trên S3 của tệp hướng dẫn (không chứa nội dung file).',
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey!: string;

  @Column({
    comment: 'Tên tệp gốc do người tải lên.',
    name: 'original_name',
    type: 'varchar',
    length: 255,
  })
  originalName!: string;

  @Column({
    comment: 'Định dạng nội dung (MIME type) của tệp hướng dẫn.',
    name: 'mime_type',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  mimeType!: string | null;

  @Column({
    comment: 'Kích thước tệp tính bằng byte tại thời điểm tải lên.',
    name: 'size_bytes',
    type: 'integer',
    nullable: true,
  })
  sizeBytes!: number | null;

  @Column({
    comment:
      'Thứ tự file hướng dẫn trong trường (0-based, dùng để tải theo index).',
    name: 'sort_order',
    type: 'integer',
    default: 0,
  })
  sortOrder!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
