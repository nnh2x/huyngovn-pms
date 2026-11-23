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
    comment: 'Định danh duy nhất của trung tâm chi phí.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của trung tâm chi phí.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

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
    comment: 'Định danh bản ghi cấp cha của trung tâm chi phí.',
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của trung tâm chi phí.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: CostCenterStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo trung tâm chi phí.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật trung tâm chi phí gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
