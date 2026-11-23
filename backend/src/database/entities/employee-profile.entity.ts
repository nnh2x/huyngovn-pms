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
    comment: 'Định danh duy nhất của bản ghi EmployeeProfile.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường userId.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi EmployeeProfile.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường employeeCode trong bản ghi EmployeeProfile.',
    name: 'employee_code',
    type: 'varchar',
    length: 64,
  })
  employeeCode!: string;

  @Column({
    comment: 'Giá trị của trường fullName trong bản ghi EmployeeProfile.',
    name: 'full_name',
    type: 'varchar',
    length: 255,
  })
  fullName!: string;

  @Column({
    comment: 'Giá trị của trường jobTitle trong bản ghi EmployeeProfile.',
    name: 'job_title',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  jobTitle!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường reportsToUserId.',
    name: 'reports_to_user_id',
    type: 'uuid',
    nullable: true,
  })
  reportsToUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reports_to_user_id' })
  reportsTo!: User | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi EmployeeProfile.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi EmployeeProfile gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
