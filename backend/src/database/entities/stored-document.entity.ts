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
    comment: 'Định danh duy nhất của stored document.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu stored document.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác uploaded trên stored document.',
    name: 'uploaded_by_user_id',
    type: 'uuid',
  })
  uploadedByUserId!: string;

  @Column({
    comment: 'Giá trị original name của stored document.',
    name: 'original_name',
    type: 'varchar',
    length: 255,
  })
  originalName!: string;

  @Column({
    comment: 'Giá trị mime type của stored document.',
    name: 'mime_type',
    type: 'varchar',
    length: 128,
  })
  mimeType!: string;

  @Column({
    comment: 'Giá trị size bytes của stored document.',
    name: 'size_bytes',
    type: 'integer',
  })
  sizeBytes!: number;

  @Column({
    comment: 'Giá trị storage key của stored document.',
    name: 'storage_key',
    type: 'varchar',
    length: 512,
  })
  storageKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo stored document.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
