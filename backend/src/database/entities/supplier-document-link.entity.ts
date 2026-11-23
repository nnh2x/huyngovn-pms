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
    comment: 'Định danh duy nhất của supplier document link.',
  })
  id!: string;

  @Column({
    comment: 'Định danh profile liên quan.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment: 'Định danh document liên quan.',
    name: 'document_id',
    type: 'uuid',
  })
  documentId!: string;

  @ManyToOne(() => StoredDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document!: StoredDocument;

  @Column({
    comment: 'Giá trị doc type của supplier document link.',
    type: 'varchar',
    length: 64,
    default: 'supporting',
  })
  docType!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier document link.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
