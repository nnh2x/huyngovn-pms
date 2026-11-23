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
    comment: 'Định danh duy nhất của buyer supplier relationship.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh buyer tenant liên quan.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Index()
  @Column({
    comment: 'Định danh supplier tenant liên quan.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh supplier profile liên quan.',
    name: 'supplier_profile_id',
    type: 'uuid',
  })
  supplierProfileId!: string;

  @Column({
    comment: 'Trạng thái hiện tại của buyer supplier relationship.',
    type: 'varchar',
    length: 32,
    default: 'invited',
  })
  status!: BuyerSupplierLinkStatus;

  @Column({
    comment: 'Giá trị categories của buyer supplier relationship.',
    type: 'simple-json',
    default: '[]',
  })
  categories!: string[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo buyer supplier relationship.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật buyer supplier relationship gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
