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
    comment: 'Định danh duy nhất của bản ghi ItemCategory.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi ItemCategory.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi ItemCategory.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi ItemCategory.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Index()
  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường parentId.',
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi ItemCategory.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: ItemCategoryStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi ItemCategory.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi ItemCategory gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
