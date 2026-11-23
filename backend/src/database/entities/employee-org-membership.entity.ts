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
    comment: 'Định danh duy nhất của employee org membership.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu employee org membership.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh user liên quan.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    comment: 'Định danh org unit liên quan.',
    name: 'org_unit_id',
    type: 'uuid',
  })
  orgUnitId!: string;

  @ManyToOne(() => OrgUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'org_unit_id' })
  orgUnit!: OrgUnit;

  @Column({
    comment: 'Định danh manager user liên quan.',
    name: 'manager_user_id',
    type: 'uuid',
    nullable: true,
  })
  managerUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'manager_user_id' })
  manager!: User | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo employee org membership.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật employee org membership gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
