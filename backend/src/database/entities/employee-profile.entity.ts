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
import { User } from './user.entity';

@Entity({ name: 'employee_profiles' })
export class EmployeeProfile {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của hồ sơ nhân viên.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Định danh người dùng của hồ sơ nhân viên.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của hồ sơ nhân viên.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã nhân viên duy nhất trong tenant.',
    name: 'employee_code',
    type: 'varchar',
    length: 64,
  })
  employeeCode!: string;

  @Column({
    comment: 'Họ và tên đầy đủ của nhân viên.',
    name: 'full_name',
    type: 'varchar',
    length: 255,
  })
  fullName!: string;

  @Column({
    comment: 'Chức danh công việc của nhân viên.',
    name: 'job_title',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  jobTitle!: string | null;

  @Column({
    comment: 'Định danh người quản lý trực tiếp của hồ sơ nhân viên.',
    name: 'reports_to_user_id',
    type: 'uuid',
    nullable: true,
  })
  reportsToUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reports_to_user_id' })
  reportsTo!: User | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo hồ sơ nhân viên.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật hồ sơ nhân viên gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
