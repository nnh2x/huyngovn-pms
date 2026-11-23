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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của company profile.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Định danh tenant sở hữu company profile.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @Column({
    comment: 'Giá trị legal name của company profile.',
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
    comment: 'Giá trị legal address line1 của company profile.',
    name: 'legal_address_line1',
    type: 'varchar',
    length: 255,
  })
  legalAddressLine1!: string;

  @Column({
    comment: 'Giá trị legal address line2 của company profile.',
    name: 'legal_address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  legalAddressLine2!: string | null;

  @Column({
    comment: 'Giá trị legal city của company profile.',
    name: 'legal_city',
    type: 'varchar',
    length: 128,
  })
  legalCity!: string;

  @Column({
    comment: 'Giá trị legal country của company profile.',
    name: 'legal_country',
    type: 'varchar',
    length: 2,
    default: 'VN',
  })
  legalCountry!: string;

  @Column({
    comment: 'Giá trị locale của company profile.',
    type: 'varchar',
    length: 16,
    default: 'vi-VN',
  })
  locale!: string;

  @Column({
    comment: 'Định danh logo document liên quan.',
    name: 'logo_document_id',
    type: 'uuid',
    nullable: true,
  })
  logoDocumentId!: string | null;

  @OneToMany(() => CompanyBankAccount, (b) => b.profile)
  bankAccounts!: CompanyBankAccount[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo company profile.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật company profile gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm company profile.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
