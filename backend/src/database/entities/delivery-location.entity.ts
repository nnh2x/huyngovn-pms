import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type DeliveryLocationStatus = 'active' | 'inactive';

@Entity({ name: 'delivery_locations' })
@Index(['tenantId', 'code'], { unique: true })
export class DeliveryLocation {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của delivery location.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu delivery location.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị code của delivery location.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị name của delivery location.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị address line1 của delivery location.',
    name: 'address_line1',
    type: 'varchar',
    length: 255,
  })
  addressLine1!: string;

  @Column({
    comment: 'Giá trị address line2 của delivery location.',
    name: 'address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  addressLine2!: string | null;

  @Column({
    comment: 'Giá trị city của delivery location.',
    type: 'varchar',
    length: 128,
  })
  city!: string;

  @Column({
    comment: 'Giá trị postal code của delivery location.',
    name: 'postal_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  postalCode!: string | null;

  @Column({
    comment: 'Giá trị country của delivery location.',
    type: 'varchar',
    length: 2,
    default: 'VN',
  })
  country!: string;

  @Column({
    comment: 'Giá trị receiving contact name của delivery location.',
    name: 'receiving_contact_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactName!: string | null;

  @Column({
    comment: 'Giá trị receiving contact phone của delivery location.',
    name: 'receiving_contact_phone',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  receivingContactPhone!: string | null;

  @Column({
    comment: 'Giá trị receiving contact email của delivery location.',
    name: 'receiving_contact_email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactEmail!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của delivery location.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: DeliveryLocationStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo delivery location.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật delivery location gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
