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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'legal_name', type: 'varchar', length: 255 })
  legalName!: string;

  @Column({ name: 'tax_id', type: 'varchar', length: 64 })
  taxId!: string;

  @Column({ name: 'legal_address', type: 'varchar', length: 512 })
  legalAddress!: string;

  @Column({ type: 'varchar', length: 32, default: 'draft' })
  status!: SupplierRegistrationStatus;

  @Column({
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

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
