import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_issued_versions' })
@Index(['purchaseOrderId', 'versionNumber'], { unique: true })
@Index(['tenantId', 'issueIdempotencyKey'], { unique: true })
export class PurchaseOrderIssuedVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'version_number', type: 'int' })
  versionNumber!: number;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ name: 'total_amount', type: 'decimal', precision: 18, scale: 2 })
  totalAmount!: string;

  @Column({
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({ name: 'issued_by_user_id', type: 'uuid' })
  issuedByUserId!: string;

  @Column({ name: 'issued_at', type: timestampColumnType })
  issuedAt!: Date;

  @Column({ name: 'issue_idempotency_key', type: 'varchar', length: 128 })
  issueIdempotencyKey!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
