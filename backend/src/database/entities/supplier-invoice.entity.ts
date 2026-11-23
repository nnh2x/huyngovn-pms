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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierInvoice.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SupplierInvoice.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierTenantId.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment:
      'Giá trị của trường supplierInvoiceNumber trong bản ghi SupplierInvoice.',
    name: 'supplier_invoice_number',
    type: 'varchar',
    length: 64,
  })
  supplierInvoiceNumber!: string;

  @Column({
    comment: 'Giá trị của trường invoiceDate trong bản ghi SupplierInvoice.',
    name: 'invoice_date',
    type: 'date',
  })
  invoiceDate!: string;

  @Column({
    comment: 'Giá trị của trường currency trong bản ghi SupplierInvoice.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Giá trị của trường subtotalAmount trong bản ghi SupplierInvoice.',
    name: 'subtotal_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  subtotalAmount!: string;

  @Column({
    comment: 'Giá trị của trường taxTotalAmount trong bản ghi SupplierInvoice.',
    name: 'tax_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxTotalAmount!: string;

  @Column({
    comment: 'Giá trị của trường totalAmount trong bản ghi SupplierInvoice.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi SupplierInvoice.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SupplierInvoiceStatus;

  @Column({
    comment:
      'Giá trị của trường createIdempotencyKey trong bản ghi SupplierInvoice.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment:
      'Giá trị của trường submitIdempotencyKey trong bản ghi SupplierInvoice.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường storedDocumentId.',
    name: 'stored_document_id',
    type: 'uuid',
    nullable: true,
  })
  storedDocumentId!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường submittedAt.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierInvoice.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi SupplierInvoice gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
