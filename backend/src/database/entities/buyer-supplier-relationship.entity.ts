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
    comment: 'Định danh duy nhất của bản ghi BuyerSupplierRelationship.',
  })
  id!: string;

  @Index()
  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường buyerTenantId.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Index()
  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierTenantId.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierProfileId.',
    name: 'supplier_profile_id',
    type: 'uuid',
  })
  supplierProfileId!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi BuyerSupplierRelationship.',
    type: 'varchar',
    length: 32,
    default: 'invited',
  })
  status!: BuyerSupplierLinkStatus;

  @Column({
    comment:
      'Giá trị của trường categories trong bản ghi BuyerSupplierRelationship.',
    type: 'simple-json',
    default: '[]',
  })
  categories!: string[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi BuyerSupplierRelationship.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi BuyerSupplierRelationship gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
