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
    comment: 'Định danh duy nhất của company bank account.',
  })
  id!: string;

  @Column({
    comment: 'Định danh profile liên quan.',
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
    comment: 'Giá trị bank name của company bank account.',
    name: 'bank_name',
    type: 'varchar',
    length: 128,
  })
  bankName!: string;

  @Column({
    comment: 'Giá trị account number của company bank account.',
    name: 'account_number',
    type: 'varchar',
    length: 64,
  })
  accountNumber!: string;

  @Column({
    comment: 'Giá trị account name của company bank account.',
    name: 'account_name',
    type: 'varchar',
    length: 255,
  })
  accountName!: string;

  @Column({
    comment: 'Giá trị currency của company bank account.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Cho biết company bank account có ở trạng thái primary hay không.',
    name: 'is_primary',
    type: 'boolean',
    default: false,
  })
  isPrimary!: boolean;

  @CreateDateColumn({
    comment: 'Thời điểm tạo company bank account.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật company bank account gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm company bank account.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
