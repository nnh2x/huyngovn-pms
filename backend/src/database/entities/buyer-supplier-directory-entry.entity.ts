import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'buyer_supplier_directory_entries' })
@Index(['buyerTenantId', 'taxId'], { unique: true })
export class BuyerSupplierDirectoryEntry {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'buyer_tenant_id', type: 'uuid' })
  buyerTenantId!: string;

  @Column({ name: 'legal_name', type: 'varchar', length: 255 })
  legalName!: string;

  @Column({ name: 'tax_id', type: 'varchar', length: 64 })
  taxId!: string;

  @Column({ name: 'legal_address', type: 'varchar', length: 512 })
  legalAddress!: string;

  @Column({ name: 'contact_name', type: 'varchar', length: 255 })
  contactName!: string;

  @Column({ name: 'contact_email', type: 'varchar', length: 320 })
  contactEmail!: string;

  @Column({ name: 'contact_phone', type: 'varchar', length: 32 })
  contactPhone!: string;

  @Column({ name: 'bank_name', type: 'varchar', length: 128, nullable: true })
  bankName!: string | null;

  @Column({
    name: 'bank_account_number',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  bankAccountNumber!: string | null;

  @Column({
    name: 'bank_account_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  bankAccountName!: string | null;

  @Column({ type: 'simple-json' })
  categories!: string[];

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: 'draft';

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
