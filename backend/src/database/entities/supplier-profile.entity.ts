import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { SupplierBankAccount } from './supplier-bank-account.entity';
import { SupplierContact } from './supplier-contact.entity';
import { SupplierDocumentLink } from './supplier-document-link.entity';

export type SupplierRegistrationStatus =
  'draft' | 'pending_review' | 'approved' | 'rejected';

@Entity({ name: 'supplier_profiles' })
@Index(['tenantId', 'taxId'], { unique: true })
export class SupplierProfile {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của supplier profile.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu supplier profile.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị legal name của supplier profile.',
    name: 'legal_name',
    type: 'varchar',
    length: 255,
  })
  legalName!: string;

  @Column({
    comment: 'Định danh tax liên quan.',
    name: 'tax_id',
    type: 'varchar',
    length: 64,
  })
  taxId!: string;

  @Column({
    comment: 'Giá trị legal address của supplier profile.',
    name: 'legal_address',
    type: 'varchar',
    length: 512,
  })
  legalAddress!: string;

  @Column({
    comment: 'Trạng thái hiện tại của supplier profile.',
    type: 'varchar',
    length: 32,
    default: 'draft',
  })
  status!: SupplierRegistrationStatus;

  @Column({
    comment: 'Giá trị rejection reason của supplier profile.',
    name: 'rejection_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  rejectionReason!: string | null;

  @OneToMany(() => SupplierContact, (c) => c.profile)
  contacts!: SupplierContact[];

  @OneToMany(() => SupplierBankAccount, (b) => b.profile)
  bankAccounts!: SupplierBankAccount[];

  @OneToMany(() => SupplierDocumentLink, (d) => d.profile)
  documents!: SupplierDocumentLink[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier profile.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật supplier profile gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
