import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { SupplierProfile } from './supplier-profile.entity';

@Entity({ name: 'supplier_contacts' })
export class SupplierContact {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierContact.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường profileId.',
    name: 'profile_id',
    type: 'uuid',
  })
  profileId!: string;

  @ManyToOne(() => SupplierProfile, (p) => p.contacts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: SupplierProfile;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi SupplierContact.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị của trường email trong bản ghi SupplierContact.',
    type: 'varchar',
    length: 320,
  })
  email!: string;

  @Column({
    comment: 'Giá trị của trường phone trong bản ghi SupplierContact.',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  phone!: string | null;

  @Column({
    comment: 'Cờ trạng thái được biểu diễn bởi trường isPrimary.',
    name: 'is_primary',
    type: 'boolean',
    default: false,
  })
  isPrimary!: boolean;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierContact.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
