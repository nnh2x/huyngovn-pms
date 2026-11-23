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
    comment: 'Định danh duy nhất của tài khoản ngân hàng của nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh hồ sơ chủ sở hữu của tài khoản ngân hàng của nhà cung cấp.',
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
    comment: 'Tên ngân hàng mở tài khoản.',
    name: 'bank_name',
    type: 'varchar',
    length: 128,
  })
  bankName!: string;

  @Column({
    comment: 'Số tài khoản dùng để nhận hoặc thực hiện thanh toán.',
    name: 'account_number',
    type: 'varchar',
    length: 64,
  })
  accountNumber!: string;

  @Column({
    comment: 'Tên chủ tài khoản theo thông tin đăng ký tại ngân hàng.',
    name: 'account_name',
    type: 'varchar',
    length: 255,
  })
  accountName!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tài khoản ngân hàng của nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
