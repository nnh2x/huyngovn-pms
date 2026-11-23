import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { StoredDocument } from './stored-document.entity';
import { SupplierProfile } from './supplier-profile.entity';

@Entity({ name: 'supplier_document_links' })
export class SupplierDocumentLink {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tài liệu của nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment: 'Định danh hồ sơ chủ sở hữu của tài liệu của nhà cung cấp.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment: 'Định danh chứng từ nghiệp vụ của tài liệu của nhà cung cấp.',
    name: 'document_id',
    type: 'uuid',
  })
  documentId!: string;

  @ManyToOne(() => StoredDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document!: StoredDocument;

  @Column({
    comment: 'Loại tài liệu pháp lý hoặc nghiệp vụ của nhà cung cấp.',
    type: 'varchar',
    length: 64,
    default: 'supporting',
    nullable: true,
    name: 'doc_type',
  })
  docType!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tài liệu của nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
