import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_invoice_lines' })
@Index(['supplierInvoiceId', 'lineNumber'], { unique: true })
export class SupplierInvoiceLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierInvoiceLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SupplierInvoiceLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierInvoiceId.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderLineId.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị của trường lineNumber trong bản ghi SupplierInvoiceLine.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment: 'Giá trị của trường quantity trong bản ghi SupplierInvoiceLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Giá trị của trường unitPrice trong bản ghi SupplierInvoiceLine.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị của trường taxAmount trong bản ghi SupplierInvoiceLine.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị của trường lineTotal trong bản ghi SupplierInvoiceLine.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierInvoiceLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
