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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ type: 'varchar', length: 64 })
  code!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'address_line1', type: 'varchar', length: 255 })
  addressLine1!: string;

  @Column({
    name: 'address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  addressLine2!: string | null;

  @Column({ type: 'varchar', length: 128 })
  city!: string;

  @Column({ name: 'postal_code', type: 'varchar', length: 32, nullable: true })
  postalCode!: string | null;

  @Column({ type: 'varchar', length: 2, default: 'VN' })
  country!: string;

  @Column({
    name: 'receiving_contact_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactName!: string | null;

  @Column({
    name: 'receiving_contact_phone',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  receivingContactPhone!: string | null;

  @Column({
    name: 'receiving_contact_email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactEmail!: string | null;

  @Column({ type: 'varchar', length: 16, default: 'active' })
  status!: DeliveryLocationStatus;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
