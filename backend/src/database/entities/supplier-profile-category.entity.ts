import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ItemCategory } from './item-category.entity';
import { SupplierProfile } from './supplier-profile.entity';

@Entity({ name: 'supplier_profile_categories' })
@Index(
  'IDX_supplier_profile_categories_profile_category',
  ['profileId', 'categoryId'],
  { unique: true },
)
export class SupplierProfileCategory {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dòng danh mục NCC.',
  })
  id!: string;

  @Column({
    comment: 'Hồ sơ NCC gắn với danh mục hàng hóa.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (profile) => profile.categoryRows, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment: 'Danh mục hàng hóa của tenant buyer.',
    name: 'category_id',
    type: 'uuid',
  })
  categoryId!: string;

  @ManyToOne(() => ItemCategory, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_id' })
  category!: ItemCategory;
}
