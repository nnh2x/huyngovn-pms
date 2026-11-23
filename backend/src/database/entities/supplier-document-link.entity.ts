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
    comment: 'Định danh duy nhất của bản ghi SupplierDocumentLink.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường profileId.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường documentId.',
    name: 'document_id',
    type: 'uuid',
  })
  documentId!: string;

  @ManyToOne(() => StoredDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document!: StoredDocument;

  @Column({
    comment: 'Giá trị của trường docType trong bản ghi SupplierDocumentLink.',
    type: 'varchar',
    length: 64,
    default: 'supporting',
    nullable: true,
    name: 'doc_type',
  })
  docType!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierDocumentLink.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
