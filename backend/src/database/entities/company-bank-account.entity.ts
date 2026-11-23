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
    comment: 'Định danh duy nhất của tài khoản ngân hàng của công ty.',
  })
  id!: string;

  @Column({
    comment: 'Định danh hồ sơ chủ sở hữu của tài khoản ngân hàng của công ty.',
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

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment:
      'Cho biết đây có phải thông tin liên hệ hoặc tài khoản mặc định hay không.',
    name: 'is_primary',
    type: 'boolean',
    default: false,
  })
  isPrimary!: boolean;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tài khoản ngân hàng của công ty.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật tài khoản ngân hàng của công ty gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment:
      'Thời điểm xóa mềm tài khoản ngân hàng của công ty; để trống nếu còn hiệu lực.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
