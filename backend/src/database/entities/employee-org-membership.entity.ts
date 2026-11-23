import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { OrgUnit } from './org-unit.entity';
import { User } from './user.entity';

@Entity({ name: 'employee_org_memberships' })
@Index(['tenantId', 'userId'], { unique: true })
export class EmployeeOrgMembership {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của quan hệ nhân viên với đơn vị tổ chức.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của quan hệ nhân viên với đơn vị tổ chức.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh người dùng của quan hệ nhân viên với đơn vị tổ chức.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    comment:
      'Định danh đơn vị tổ chức của quan hệ nhân viên với đơn vị tổ chức.',
    name: 'org_unit_id',
    type: 'uuid',
  })
  orgUnitId!: string;

  @ManyToOne(() => OrgUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_unit_id' })
  orgUnit!: OrgUnit;

  @Column({
    comment:
      'Định danh người quản lý của quan hệ nhân viên với đơn vị tổ chức.',
    name: 'manager_user_id',
    type: 'uuid',
    nullable: true,
  })
  managerUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'manager_user_id' })
  manager!: User | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo quan hệ nhân viên với đơn vị tổ chức.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật quan hệ nhân viên với đơn vị tổ chức gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
