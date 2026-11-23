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
    comment: 'Định danh duy nhất của user.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({ comment: 'Giá trị email của user.', type: 'varchar', length: 320 })
  email!: string;

  @Column({
    comment: 'Giá trị password hash của user.',
    name: 'password_hash',
    type: 'varchar',
    length: 255,
  })
  passwordHash!: string;

  @Column({ comment: 'Giá trị role của user.', type: 'varchar', length: 32 })
  role!: UserRole;

  @Column({
    comment: 'Giá trị account status của user.',
    name: 'account_status',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  accountStatus!: 'active' | 'inactive';

  @Column({
    comment: 'Giá trị supplier portal role của user.',
    name: 'supplier_portal_role',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  supplierPortalRole!: SupplierPortalRole | null;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu user.',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.users, { nullable: true })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant | null;

  @OneToMany(() => RefreshSession, (session) => session.user)
  refreshSessions!: RefreshSession[];

  @OneToMany(() => TenantMembership, (m) => m.user)
  memberships!: TenantMembership[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo user.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật user gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
