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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({ name: 'document_id', type: 'uuid' })
  documentId!: string;

  @ManyToOne(() => StoredDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document!: StoredDocument;

  @Column({ type: 'varchar', length: 64, default: 'supporting' })
  docType!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
