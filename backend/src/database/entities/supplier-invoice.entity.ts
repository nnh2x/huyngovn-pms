import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SupplierInvoiceStatus = 'draft' | 'submitted' | 'cancelled';

@Entity({ name: 'supplier_invoices' })
@Index(['supplierTenantId', 'supplierInvoiceNumber'], { unique: true })
@Index(['tenantId', 'createIdempotencyKey'], { unique: true })
export class SupplierInvoice {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'supplier_tenant_id', type: 'uuid' })
  supplierTenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'supplier_invoice_number', type: 'varchar', length: 64 })
  supplierInvoiceNumber!: string;

  @Column({ name: 'invoice_date', type: 'date' })
  invoiceDate!: string;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency!: string;

  @Column({
    name: 'subtotal_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  subtotalAmount!: string;

  @Column({
    name: 'tax_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxTotalAmount!: string;

  @Column({
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: SupplierInvoiceStatus;

  @Column({
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({ name: 'stored_document_id', type: 'uuid', nullable: true })
  storedDocumentId!: string | null;

  @Column({ name: 'submitted_at', type: timestampColumnType, nullable: true })
  submittedAt!: Date | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
