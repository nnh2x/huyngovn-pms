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
  | 'invited'
  | 'active'
  | 'suspended'
  | 'blacklisted';

@Entity({ name: 'buyer_supplier_relationships' })
@Index(['buyerTenantId', 'supplierTenantId'], { unique: true })
export class BuyerSupplierRelationship {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'buyer_tenant_id', type: 'uuid' })
  buyerTenantId!: string;

  @Index()
  @Column({ name: 'supplier_tenant_id', type: 'uuid' })
  supplierTenantId!: string;

  @Column({ name: 'supplier_profile_id', type: 'uuid' })
  supplierProfileId!: string;

  @Column({ type: 'varchar', length: 32, default: 'invited' })
  status!: BuyerSupplierLinkStatus;

  @Column({ type: 'simple-json', default: '[]' })
  categories!: string[];

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}