import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { CompanyBankAccount } from './company-bank-account.entity';
import { Tenant } from './tenant.entity';

@Entity({ name: 'company_profiles' })
export class CompanyProfile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @Column({ name: 'legal_name', type: 'varchar', length: 255 })
  legalName!: string;

  @Column({ name: 'tax_id', type: 'varchar', length: 64 })
  taxId!: string;

  @Column({ name: 'legal_address_line1', type: 'varchar', length: 255 })
  legalAddressLine1!: string;

  @Column({
    name: 'legal_address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  legalAddressLine2!: string | null;

  @Column({ name: 'legal_city', type: 'varchar', length: 128 })
  legalCity!: string;

  @Column({ name: 'legal_country', type: 'varchar', length: 2, default: 'VN' })
  legalCountry!: string;

  @Column({ type: 'varchar', length: 16, default: 'vi-VN' })
  locale!: string;

  @Column({ name: 'logo_document_id', type: 'uuid', nullable: true })
  logoDocumentId!: string | null;

  @OneToMany(() => CompanyBankAccount, (b) => b.profile)
  bankAccounts!: CompanyBankAccount[];

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: timestampColumnType })
  deletedAt!: Date | null;
}
