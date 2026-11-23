import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { SupplierProfile } from './supplier-profile.entity';

@Entity({ name: 'supplier_bank_accounts' })
@Index(['profileId', 'accountNumber'], { unique: true })
export class SupplierBankAccount {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của supplier bank account.',
  })
  id!: string;

  @Column({
    comment: 'Định danh profile liên quan.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.bankAccounts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment: 'Giá trị bank name của supplier bank account.',
    name: 'bank_name',
    type: 'varchar',
    length: 128,
  })
  bankName!: string;

  @Column({
    comment: 'Giá trị account number của supplier bank account.',
    name: 'account_number',
    type: 'varchar',
    length: 64,
  })
  accountNumber!: string;

  @Column({
    comment: 'Giá trị account name của supplier bank account.',
    name: 'account_name',
    type: 'varchar',
    length: 255,
  })
  accountName!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier bank account.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
