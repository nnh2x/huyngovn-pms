import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_response_attachments' })
export class InformationResponseAttachment {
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
    comment: 'Phản hồi chứa tệp đính kèm này.',
    name: 'response_id',
    type: 'uuid',
  })
  responseId!: string;
  @Column({
    comment: 'Phiên bản đã nộp mà tệp được chốt vào (null = đang ở bản nháp).',
    name: 'response_version_id',
    type: 'uuid',
    nullable: true,
  })
  responseVersionId!: string | null;
  @Column({
    comment: 'Field tải tệp mà tệp thuộc về.',
    name: 'field_key',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  fieldKey!: string | null;
  @Column({
    comment: 'Liên kết (tùy chọn) tới stored_documents dùng chung.',
    name: 'stored_document_id',
    type: 'uuid',
    nullable: true,
  })
  storedDocumentId!: string | null;
  @Column({
    comment: 'Tên tệp gốc do người dùng tải lên.',
    name: 'original_name',
    type: 'varchar',
    length: 255,
  })
  originalName!: string;
  @Column({
    comment: 'Định dạng nội dung (MIME type) của tệp.',
    name: 'mime_type',
    type: 'varchar',
    length: 128,
  })
  mimeType!: string;
  @Column({
    comment: 'Kích thước tệp tính bằng byte.',
    name: 'size_bytes',
    type: 'integer',
  })
  sizeBytes!: number;
  @Column({
    comment: 'Khóa lưu trữ nội bộ của tệp (không expose ra ngoài).',
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey!: string;
  @Column({
    comment: 'Số phiên bản của tệp đính kèm.',
    type: 'integer',
    default: 1,
  })
  version!: number;
  @Column({ comment: 'Người tải tệp lên.', name: 'uploaded_by', type: 'uuid' })
  uploadedBy!: string;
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
