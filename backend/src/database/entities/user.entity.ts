import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type {
  UserRole,
  SupplierPortalRole,
} from '../../modules/auth/auth.types';
import { RefreshSession } from './refresh-session.entity';
import { TenantMembership } from './tenant-membership.entity';
import { timestampColumnType } from '../column-types';
import { Tenant } from './tenant.entity';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của người dùng.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Địa chỉ email dùng để liên hệ hoặc đăng nhập.',
    type: 'varchar',
    length: 320,
  })
  email!: string;

  @Column({
    comment: 'Giá trị băm của mật khẩu; không lưu mật khẩu dạng rõ.',
    name: 'password_hash',
    type: 'varchar',
    length: 255,
  })
  passwordHash!: string;

  @Column({
    comment:
      'Yêu cầu người dùng đổi mật khẩu khởi tạo trước khi dùng hệ thống.',
    name: 'must_change_password',
    type: 'boolean',
    default: false,
  })
  mustChangePassword!: boolean;

  @Column({
    comment: 'Vai trò phân quyền của người dùng trong hệ thống.',
    type: 'varchar',
    length: 32,
  })
  role!: UserRole;

  @Column({
    comment:
      'Trạng thái hoạt động và quyền đăng nhập của tài khoản người dùng.',
    name: 'account_status',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  accountStatus!: 'active' | 'inactive';

  @Column({
    comment: 'Vai trò của người dùng trên cổng nhà cung cấp.',
    name: 'supplier_portal_role',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  supplierPortalRole!: SupplierPortalRole | null;

  @Index('IDX_users_supplier_profile_id')
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của người dùng.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Index()
  @Column({
    comment: 'Hồ sơ nhà cung cấp mà tài khoản người dùng đại diện trực tiếp.',
    name: 'supplier_profile_id',
    type: 'uuid',
    nullable: true,
  })
  supplierProfileId!: string | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.users, { nullable: true })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant | null;

  @OneToMany(() => RefreshSession, (session) => session.user)
  refreshSessions!: RefreshSession[];

  @OneToMany(() => TenantMembership, (m) => m.user)
  memberships!: TenantMembership[];

  @Column({
    comment: 'Địa chỉ IP của lần đăng nhập gần nhất.',
    name: 'last_login_ip',
    type: 'varchar',
    length: 45,
    nullable: true,
  })
  lastLoginIp!: string | null;

  @Column({
    comment: 'Thời điểm đăng nhập gần nhất.',
    name: 'last_login_at',
    type: timestampColumnType,
    nullable: true,
  })
  lastLoginAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo người dùng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật người dùng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
