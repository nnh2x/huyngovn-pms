import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { timestampColumnType } from '../column-types';
import { User } from './user.entity';

@Entity({ name: 'tenant_memberships' })
@Index(['tenantId', 'userId'], { unique: true })
export class TenantMembership {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi TenantMembership.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi TenantMembership.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường userId.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => Tenant, (tenant) => tenant.memberships, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant;

  @ManyToOne(() => User, (user) => user.memberships, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi TenantMembership.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
