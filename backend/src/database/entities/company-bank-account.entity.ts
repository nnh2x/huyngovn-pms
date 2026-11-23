import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { CompanyProfile } from './company-profile.entity';

@Entity({ name: 'company_bank_accounts' })
@Index(['profileId', 'accountNumber'], { unique: true })
export class CompanyBankAccount {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi CompanyBankAccount.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường profileId.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => CompanyProfile, (p) => p.bankAccounts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'profile_id' })
  profile!: CompanyProfile;

  @Column({
    comment: 'Giá trị của trường bankName trong bản ghi CompanyBankAccount.',
    name: 'bank_name',
    type: 'varchar',
    length: 128,
  })
  bankName!: string;

  @Column({
    comment:
      'Giá trị của trường accountNumber trong bản ghi CompanyBankAccount.',
    name: 'account_number',
    type: 'varchar',
    length: 64,
  })
  accountNumber!: string;

  @Column({
    comment: 'Giá trị của trường accountName trong bản ghi CompanyBankAccount.',
    name: 'account_name',
    type: 'varchar',
    length: 255,
  })
  accountName!: string;

  @Column({
    comment: 'Giá trị của trường currency trong bản ghi CompanyBankAccount.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Cờ trạng thái được biểu diễn bởi trường isPrimary.',
    name: 'is_primary',
    type: 'boolean',
    default: false,
  })
  isPrimary!: boolean;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi CompanyBankAccount.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi CompanyBankAccount gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm bản ghi CompanyBankAccount.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
