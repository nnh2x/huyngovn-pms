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
    comment: 'Định danh duy nhất của supplier invoice.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu supplier invoice.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier tenant liên quan.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Giá trị supplier invoice number của supplier invoice.',
    name: 'supplier_invoice_number',
    type: 'varchar',
    length: 64,
  })
  supplierInvoiceNumber!: string;

  @Column({
    comment: 'Giá trị invoice date của supplier invoice.',
    name: 'invoice_date',
    type: 'date',
  })
  invoiceDate!: string;

  @Column({
    comment: 'Giá trị currency của supplier invoice.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Giá trị subtotal amount của supplier invoice.',
    name: 'subtotal_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  subtotalAmount!: string;

  @Column({
    comment: 'Giá trị tax total amount của supplier invoice.',
    name: 'tax_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxTotalAmount!: string;

  @Column({
    comment: 'Giá trị total amount của supplier invoice.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment: 'Trạng thái hiện tại của supplier invoice.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SupplierInvoiceStatus;

  @Column({
    comment: 'Giá trị create idempotency key của supplier invoice.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment: 'Giá trị submit idempotency key của supplier invoice.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Định danh stored document liên quan.',
    name: 'stored_document_id',
    type: 'uuid',
    nullable: true,
  })
  storedDocumentId!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác submitted trên supplier invoice.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên supplier invoice.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier invoice.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật supplier invoice gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
