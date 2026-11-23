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
    comment: 'Định danh duy nhất của bản ghi DeliveryLocation.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi DeliveryLocation.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường code trong bản ghi DeliveryLocation.',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Giá trị của trường name trong bản ghi DeliveryLocation.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Giá trị của trường addressLine1 trong bản ghi DeliveryLocation.',
    name: 'address_line1',
    type: 'varchar',
    length: 255,
  })
  addressLine1!: string;

  @Column({
    comment: 'Giá trị của trường addressLine2 trong bản ghi DeliveryLocation.',
    name: 'address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  addressLine2!: string | null;

  @Column({
    comment: 'Giá trị của trường city trong bản ghi DeliveryLocation.',
    type: 'varchar',
    length: 128,
  })
  city!: string;

  @Column({
    comment: 'Giá trị của trường postalCode trong bản ghi DeliveryLocation.',
    name: 'postal_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  postalCode!: string | null;

  @Column({
    comment: 'Giá trị của trường country trong bản ghi DeliveryLocation.',
    type: 'varchar',
    length: 2,
    default: 'VN',
  })
  country!: string;

  @Column({
    comment:
      'Giá trị của trường receivingContactName trong bản ghi DeliveryLocation.',
    name: 'receiving_contact_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactName!: string | null;

  @Column({
    comment:
      'Giá trị của trường receivingContactPhone trong bản ghi DeliveryLocation.',
    name: 'receiving_contact_phone',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  receivingContactPhone!: string | null;

  @Column({
    comment:
      'Giá trị của trường receivingContactEmail trong bản ghi DeliveryLocation.',
    name: 'receiving_contact_email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactEmail!: string | null;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi DeliveryLocation.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: DeliveryLocationStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi DeliveryLocation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi DeliveryLocation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
