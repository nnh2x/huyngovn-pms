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
    comment: 'Định danh duy nhất của bản ghi SupplierBankAccount.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường profileId.',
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
    comment: 'Giá trị của trường bankName trong bản ghi SupplierBankAccount.',
    name: 'bank_name',
    type: 'varchar',
    length: 128,
  })
  bankName!: string;

  @Column({
    comment:
      'Giá trị của trường accountNumber trong bản ghi SupplierBankAccount.',
    name: 'account_number',
    type: 'varchar',
    length: 64,
  })
  accountNumber!: string;

  @Column({
    comment:
      'Giá trị của trường accountName trong bản ghi SupplierBankAccount.',
    name: 'account_name',
    type: 'varchar',
    length: 255,
  })
  accountName!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierBankAccount.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
