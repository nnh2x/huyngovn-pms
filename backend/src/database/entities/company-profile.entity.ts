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
    comment: 'Định danh duy nhất của bản ghi CompanyProfile.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi CompanyProfile.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @Column({
    comment: 'Giá trị của trường legalName trong bản ghi CompanyProfile.',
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
    comment:
      'Giá trị của trường legalAddressLine1 trong bản ghi CompanyProfile.',
    name: 'legal_address_line1',
    type: 'varchar',
    length: 255,
  })
  legalAddressLine1!: string;

  @Column({
    comment:
      'Giá trị của trường legalAddressLine2 trong bản ghi CompanyProfile.',
    name: 'legal_address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  legalAddressLine2!: string | null;

  @Column({
    comment: 'Giá trị của trường legalCity trong bản ghi CompanyProfile.',
    name: 'legal_city',
    type: 'varchar',
    length: 128,
  })
  legalCity!: string;

  @Column({
    comment: 'Giá trị của trường legalCountry trong bản ghi CompanyProfile.',
    name: 'legal_country',
    type: 'varchar',
    length: 2,
    default: 'VN',
  })
  legalCountry!: string;

  @Column({
    comment: 'Giá trị của trường locale trong bản ghi CompanyProfile.',
    type: 'varchar',
    length: 16,
    default: 'vi-VN',
  })
  locale!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường logoDocumentId.',
    name: 'logo_document_id',
    type: 'uuid',
    nullable: true,
  })
  logoDocumentId!: string | null;

  @OneToMany(() => CompanyBankAccount, (b) => b.profile)
  bankAccounts!: CompanyBankAccount[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi CompanyProfile.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi CompanyProfile gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm bản ghi CompanyProfile.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
