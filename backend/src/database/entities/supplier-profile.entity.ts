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
    comment: 'Định danh duy nhất của hồ sơ nhà cung cấp.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của hồ sơ nhà cung cấp.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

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
    comment: 'Địa chỉ đăng ký pháp lý của nhà cung cấp.',
    name: 'legal_address',
    type: 'varchar',
    length: 512,
  })
  legalAddress!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của hồ sơ nhà cung cấp.',
    type: 'varchar',
    length: 32,
    default: 'draft',
  })
  status!: SupplierRegistrationStatus;

  @Column({
    comment: 'Lý do bản ghi hoặc hàng nhận bị từ chối.',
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
    comment: 'Thời điểm tạo hồ sơ nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật hồ sơ nhà cung cấp gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
