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
    comment: 'Định danh duy nhất của bản ghi OrgUnit.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi OrgUnit.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường type trong bản ghi OrgUnit.',
    type: 'varchar',
    length: 16,
  })
  type!: OrgUnitType;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi OrgUnit.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi OrgUnit.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường parentId.',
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
    comment: 'Thời điểm tạo bản ghi OrgUnit.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi OrgUnit gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;

  @DeleteDateColumn({
    comment: 'Thời điểm xóa mềm bản ghi OrgUnit.',
    name: 'deleted_at',
    type: timestampColumnType,
  })
  deletedAt!: Date | null;
}
