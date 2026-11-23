import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { SupplierProfile } from './supplier-profile.entity';

@Entity({ name: 'supplier_contacts' })
export class SupplierContact {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của đầu mối liên hệ của nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment: 'Định danh hồ sơ chủ sở hữu của đầu mối liên hệ của nhà cung cấp.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.contacts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment: 'Tên hiển thị của bản ghi.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Địa chỉ email dùng để liên hệ hoặc đăng nhập.',
    type: 'varchar',
    length: 320,
  })
  email!: string;

  @Column({
    comment: 'Số điện thoại liên hệ.',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  phone!: string | null;

  @Column({
    comment:
      'Cho biết đây có phải thông tin liên hệ hoặc tài khoản mặc định hay không.',
    name: 'is_primary',
    type: 'boolean',
    default: false,
  })
  isPrimary!: boolean;

  @CreateDateColumn({
    comment: 'Thời điểm tạo đầu mối liên hệ của nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
