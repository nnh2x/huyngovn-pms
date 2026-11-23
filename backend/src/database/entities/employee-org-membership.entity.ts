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
    comment: 'Định danh duy nhất của bản ghi EmployeeOrgMembership.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi EmployeeOrgMembership.',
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

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường orgUnitId.',
    name: 'org_unit_id',
    type: 'uuid',
  })
  orgUnitId!: string;

  @ManyToOne(() => OrgUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_unit_id' })
  orgUnit!: OrgUnit;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường managerUserId.',
    name: 'manager_user_id',
    type: 'uuid',
    nullable: true,
  })
  managerUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'manager_user_id' })
  manager!: User | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi EmployeeOrgMembership.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi EmployeeOrgMembership gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
