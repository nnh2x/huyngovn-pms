import {
  Entity,
  Index,
  ManyToOne,
  JoinColumn,
  Column,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ItemMaster } from './item-master.entity';
import { ItemCategory } from './item-category.entity';

/**
 * Many-to-many assignment between catalog items and item categories.
 * An item can belong to several categories; deleting either side
 * removes the assignment (cascade), not the other entity.
 */
@Entity({ name: 'item_master_categories' })
@Index(['itemMasterId', 'categoryId'], { unique: true })
export class ItemMasterCategory {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một quan hệ hàng hóa – nhóm hàng.',
  })
  id!: string;

  @Column({
    comment: 'Định danh hàng hóa trong danh mục được xếp vào nhóm hàng.',
    name: 'item_master_id',
    type: 'uuid',
  })
  itemMasterId!: string;

  @ManyToOne(() => ItemMaster, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_master_id' })
  item!: ItemMaster;

  @Column({
    comment: 'Định danh nhóm hàng mà hàng hóa thuộc về.',
    name: 'category_id',
    type: 'uuid',
  })
  categoryId!: string;

  @ManyToOne(() => ItemCategory, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_id' })
  category!: ItemCategory;
}
