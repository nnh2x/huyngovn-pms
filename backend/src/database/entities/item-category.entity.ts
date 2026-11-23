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
    comment: 'Định danh duy nhất của item category.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu item category.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị code của item category.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị name của item category.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Index()
  @Column({
    comment: 'Định danh parent liên quan.',
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của item category.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ItemCategoryStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo item category.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật item category gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
