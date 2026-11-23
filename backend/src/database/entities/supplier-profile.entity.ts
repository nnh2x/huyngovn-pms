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
    comment: 'Định danh duy nhất của bản ghi SupplierProfile.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SupplierProfile.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường legalName trong bản ghi SupplierProfile.',
    name: 'legal_name',
    type: 'varchar',
    length: 255,
  })
  legalName!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường taxId.',
    name: 'tax_id',
    type: 'varchar',
    length: 64,
  })
  taxId!: string;

  @Column({
    comment: 'Giá trị của trường legalAddress trong bản ghi SupplierProfile.',
    name: 'legal_address',
    type: 'varchar',
    length: 512,
  })
  legalAddress!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi SupplierProfile.',
    type: 'varchar',
    length: 32,
    default: 'draft',
  })
  status!: SupplierRegistrationStatus;

  @Column({
    comment:
      'Giá trị của trường rejectionReason trong bản ghi SupplierProfile.',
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
    comment: 'Thời điểm tạo bản ghi SupplierProfile.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi SupplierProfile gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
