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
    comment: 'Định danh duy nhất của địa điểm giao nhận.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của địa điểm giao nhận.',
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
    comment: 'Dòng địa chỉ chính của địa điểm giao nhận.',
    name: 'address_line1',
    type: 'varchar',
    length: 255,
  })
  addressLine1!: string;

  @Column({
    comment: 'Thông tin địa chỉ bổ sung của địa điểm giao nhận.',
    name: 'address_line2',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  addressLine2!: string | null;

  @Column({
    comment: 'Tỉnh hoặc thành phố của địa điểm giao nhận.',
    type: 'varchar',
    length: 128,
  })
  city!: string;

  @Column({
    comment: 'Mã bưu chính của địa điểm giao nhận.',
    name: 'postal_code',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  postalCode!: string | null;

  @Column({
    comment: 'Mã quốc gia của địa điểm giao nhận.',
    type: 'varchar',
    length: 2,
    default: 'VN',
  })
  country!: string;

  @Column({
    comment: 'Tên đầu mối phụ trách nhận hàng.',
    name: 'receiving_contact_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactName!: string | null;

  @Column({
    comment: 'Số điện thoại của đầu mối nhận hàng.',
    name: 'receiving_contact_phone',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  receivingContactPhone!: string | null;

  @Column({
    comment: 'Email của đầu mối nhận hàng tại địa điểm giao.',
    name: 'receiving_contact_email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  receivingContactEmail!: string | null;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của địa điểm giao nhận.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: DeliveryLocationStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo địa điểm giao nhận.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật địa điểm giao nhận gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
