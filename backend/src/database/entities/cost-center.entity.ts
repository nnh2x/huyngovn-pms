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
    comment: 'Định danh duy nhất của bản ghi CostCenter.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi CostCenter.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi CostCenter.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi CostCenter.',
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

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi CostCenter.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: CostCenterStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi CostCenter.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi CostCenter gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
