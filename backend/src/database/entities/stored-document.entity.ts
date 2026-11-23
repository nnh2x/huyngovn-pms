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
    comment: 'Định danh duy nhất của bản ghi StoredDocument.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi StoredDocument.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường uploadedByUserId.',
    name: 'uploaded_by_user_id',
    type: 'uuid',
  })
  uploadedByUserId!: string;

  @Column({
    comment: 'Giá trị của trường originalName trong bản ghi StoredDocument.',
    name: 'original_name',
    type: 'varchar',
    length: 255,
  })
  originalName!: string;

  @Column({
    comment: 'Giá trị của trường mimeType trong bản ghi StoredDocument.',
    name: 'mime_type',
    type: 'varchar',
    length: 128,
  })
  mimeType!: string;

  @Column({
    comment: 'Giá trị của trường sizeBytes trong bản ghi StoredDocument.',
    name: 'size_bytes',
    type: 'integer',
  })
  sizeBytes!: number;

  @Column({
    comment: 'Giá trị của trường storageKey trong bản ghi StoredDocument.',
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi StoredDocument.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
