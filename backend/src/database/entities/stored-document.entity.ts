import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'stored_documents' })
export class StoredDocument {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tệp được lưu trữ.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của tệp được lưu trữ.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Người dùng thực hiện thao tác tải tệp lên trên tệp được lưu trữ.',
    name: 'uploaded_by_user_id',
    type: 'uuid',
  })
  uploadedByUserId!: string;

  @Column({
    comment: 'Tên gốc của tệp tại thời điểm tải lên.',
    name: 'original_name',
    type: 'varchar',
    length: 255,
  })
  originalName!: string;

  @Column({
    comment: 'Kiểu nội dung MIME của tệp.',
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
    comment: 'Khóa định vị tệp trong hệ thống lưu trữ.',
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tệp được lưu trữ.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
