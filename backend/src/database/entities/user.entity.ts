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
    comment: 'Định danh duy nhất của bản ghi User.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Giá trị của trường email trong bản ghi User.',
    type: 'varchar',
    length: 320,
  })
  email!: string;

  @Column({
    comment: 'Giá trị của trường passwordHash trong bản ghi User.',
    name: 'password_hash',
    type: 'varchar',
    length: 255,
  })
  passwordHash!: string;

  @Column({
    comment: 'Giá trị của trường role trong bản ghi User.',
    type: 'varchar',
    length: 32,
  })
  role!: UserRole;

  @Column({
    comment: 'Giá trị của trường accountStatus trong bản ghi User.',
    name: 'account_status',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  accountStatus!: 'active' | 'inactive';

  @Column({
    comment: 'Giá trị của trường supplierPortalRole trong bản ghi User.',
    name: 'supplier_portal_role',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  supplierPortalRole!: SupplierPortalRole | null;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi User.',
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
    comment: 'Thời điểm tạo bản ghi User.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi User gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
