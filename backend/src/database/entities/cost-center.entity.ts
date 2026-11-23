import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type CostCenterStatus = 'active' | 'inactive';

@Entity({ name: 'cost_centers' })
@Index(['tenantId', 'code'], { unique: true })
export class CostCenter {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của cost center.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu cost center.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị code của cost center.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị name của cost center.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Định danh parent liên quan.',
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của cost center.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: CostCenterStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo cost center.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật cost center gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
