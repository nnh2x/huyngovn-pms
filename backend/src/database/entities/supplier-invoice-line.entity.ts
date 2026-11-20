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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'supplier_invoice_id', type: 'uuid' })
  supplierInvoiceId!: string;

  @Column({ name: 'purchase_order_line_id', type: 'uuid' })
  purchaseOrderLineId!: string;

  @Column({ name: 'line_number', type: 'int' })
  lineNumber!: number;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  quantity!: string | null;

  @Column({ name: 'unit_price', type: 'decimal', precision: 18, scale: 2 })
  unitPrice!: string;

  @Column({
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({ name: 'line_total', type: 'decimal', precision: 18, scale: 2 })
  lineTotal!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
