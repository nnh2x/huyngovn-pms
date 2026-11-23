import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TenantMembership } from './tenant-membership.entity';
import { timestampColumnType } from '../column-types';
import { User } from './user.entity';

export type TenantStatus = 'active' | 'suspended';

@Entity({ name: 'tenants' })
export class Tenant {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi Tenant.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Giá trị của trường slug trong bản ghi Tenant.',
    type: 'varchar',
    length: 64,
  })
  slug!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi Tenant.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi Tenant.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: TenantStatus;

  @OneToMany(() => User, (user) => user.tenant)
  users!: User[];

  @OneToMany(() => TenantMembership, (m) => m.tenant)
  memberships!: TenantMembership[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi Tenant.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi Tenant gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
