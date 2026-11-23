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
    comment: 'Định danh duy nhất của hồ sơ công ty.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của hồ sơ công ty.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @ManyToOne(() => Tenant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @Column({
    comment: 'Tên pháp lý đầy đủ theo hồ sơ đăng ký doanh nghiệp.',
    name: 'legal_name',
    type: 'varchar',
    length: 255,
  })
  legalName!: string;

  @Column({
    comment: 'Mã số thuế theo đăng ký của doanh nghiệp.',
    name: 'tax_id',
    type: 'varchar',
    length: 64,
  })
  taxId!: string;

  @Column({
    comment: 'Dòng địa chỉ chính trong hồ sơ đăng ký pháp lý của công ty.',
    name: 'legal_address_line1',
    type: 'varchar',
    length: 255,
  })
  legalAddressLine1!: string;

  @Column({
    comment: 'Thông tin bổ sung cho địa chỉ pháp lý của công ty.',
    name: 'legal_address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  legalAddressLine2!: string | null;

  @Column({
    comment: 'Tỉnh hoặc thành phố trong địa chỉ pháp lý của công ty.',
    name: 'legal_city',
    type: 'varchar',
    length: 128,
  })
  legalCity!: string;

  @Column({
    comment: 'Mã quốc gia đăng ký pháp lý của công ty.',
    name: 'legal_country',
    type: 'varchar',
    length: 2,
    default: 'VN',
  })
  legalCountry!: string;

  @Column({
    comment: 'Mã ngôn ngữ và vùng dùng để định dạng dữ liệu hiển thị.',
    type: 'varchar',
    length: 16,
    default: 'vi-VN',
  })
  locale!: string;

  @Column({
    comment: 'Định danh tệp logo của hồ sơ công ty.',
    name: 'logo_document_id',
    type: 'uuid',
    nullable: true,
  })
  logoDocumentId!: string | null;

  @OneToMany(() => CompanyBankAccount, (b) => b.profile)
  bankAccounts!: CompanyBankAccount[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo hồ sơ công ty.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật hồ sơ công ty gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm hồ sơ công ty; để trống nếu còn hiệu lực.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
