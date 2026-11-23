import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type BuyerSupplierLinkStatus =
  'invited' | 'active' | 'suspended' | 'blacklisted';

@Entity({ name: 'buyer_supplier_relationships' })
@Index(['buyerTenantId', 'supplierTenantId'], { unique: true })
export class BuyerSupplierRelationship {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của quan hệ giữa bên mua và nhà cung cấp.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Định danh tenant của bên mua của quan hệ giữa bên mua và nhà cung cấp.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Index()
  @Column({
    comment:
      'Định danh tenant của nhà cung cấp của quan hệ giữa bên mua và nhà cung cấp.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Định danh hồ sơ nhà cung cấp của quan hệ giữa bên mua và nhà cung cấp.',
    name: 'supplier_profile_id',
    type: 'uuid',
  })
  supplierProfileId!: string;

  @Column({
    comment:
      'Trạng thái xử lý hiện tại của quan hệ giữa bên mua và nhà cung cấp.',
    type: 'varchar',
    length: 32,
    default: 'invited',
  })
  status!: BuyerSupplierLinkStatus;

  @Column({
    comment: 'Các nhóm hàng mà nhà cung cấp có khả năng cung ứng.',
    type: 'simple-json',
    default: '[]',
  })
  categories!: string[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo quan hệ giữa bên mua và nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật quan hệ giữa bên mua và nhà cung cấp gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
