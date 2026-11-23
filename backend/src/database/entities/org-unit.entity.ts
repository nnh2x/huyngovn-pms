import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { User } from './user.entity';

export type OrgUnitType = 'branch' | 'department';

@Entity({ name: 'org_units' })
@Index(['tenantId', 'code'], { unique: true })
export class OrgUnit {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của đơn vị tổ chức.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của đơn vị tổ chức.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Loại đơn vị tổ chức trong cơ cấu doanh nghiệp.',
    type: 'varchar',
    length: 16,
  })
  type!: OrgUnitType;

  @Column({
    comment: 'Mã nghiệp vụ duy nhất dùng để nhận diện bản ghi.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Tên hiển thị của bản ghi.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Định danh bản ghi cấp cha của đơn vị tổ chức.',
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @ManyToOne(() => OrgUnit, (u) => u.children, { nullable: true })
  @JoinColumn({ name: 'parent_id' })
  parent!: OrgUnit | null;

  @OneToMany(() => OrgUnit, (u) => u.parent)
  children!: OrgUnit[];

  @Column({
    comment: 'Định danh người quản lý của đơn vị tổ chức.',
    name: 'manager_user_id',
    type: 'uuid',
    nullable: true,
  })
  managerUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'manager_user_id' })
  manager!: User | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo đơn vị tổ chức.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật đơn vị tổ chức gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm đơn vị tổ chức; để trống nếu còn hiệu lực.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
