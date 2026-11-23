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
    comment: 'Định danh duy nhất của hóa đơn nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của hóa đơn nhà cung cấp.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh tenant của nhà cung cấp của hóa đơn nhà cung cấp.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của hóa đơn nhà cung cấp.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Số hóa đơn do nhà cung cấp phát hành.',
    name: 'supplier_invoice_number',
    type: 'varchar',
    length: 64,
  })
  supplierInvoiceNumber!: string;

  @Column({
    comment: 'Ngày phát hành ghi trên hóa đơn của nhà cung cấp.',
    name: 'invoice_date',
    type: 'date',
  })
  invoiceDate!: string;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Tổng tiền hàng trước thuế.',
    name: 'subtotal_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  subtotalAmount!: string;

  @Column({
    comment: 'Tổng tiền thuế của hóa đơn.',
    name: 'tax_total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxTotalAmount!: string;

  @Column({
    comment: 'Tổng giá trị tiền của hóa đơn nhà cung cấp.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của hóa đơn nhà cung cấp.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SupplierInvoiceStatus;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác tạo mới trên hóa đơn nhà cung cấp.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác gửi xử lý trên hóa đơn nhà cung cấp.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Định danh tệp được lưu trữ của hóa đơn nhà cung cấp.',
    name: 'stored_document_id',
    type: 'uuid',
    nullable: true,
  })
  storedDocumentId!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác gửi xử lý đối với hóa đơn nhà cung cấp.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên hóa đơn nhà cung cấp.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo hóa đơn nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật hóa đơn nhà cung cấp gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
