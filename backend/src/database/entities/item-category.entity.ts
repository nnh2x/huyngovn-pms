import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type ItemCategoryStatus = 'active' | 'inactive';

@Entity({ name: 'item_categories' })
@Index(['tenantId', 'code'], { unique: true })
export class ItemCategory {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của danh mục hàng hóa.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của danh mục hàng hóa.',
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

  @Index()
  @Column({
    comment: 'Định danh bản ghi cấp cha của danh mục hàng hóa.',
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của danh mục hàng hóa.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ItemCategoryStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo danh mục hàng hóa.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật danh mục hàng hóa gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
