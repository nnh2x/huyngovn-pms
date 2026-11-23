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
    comment: 'Định danh duy nhất của supplier invoice line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu supplier invoice line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier invoice liên quan.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment: 'Định danh purchase order line liên quan.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị line number của supplier invoice line.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment: 'Giá trị quantity của supplier invoice line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Giá trị unit price của supplier invoice line.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị tax amount của supplier invoice line.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị line total của supplier invoice line.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier invoice line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
