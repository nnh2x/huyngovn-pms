import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'invoice_match_run_lines' })
@Index(['invoiceMatchRunId', 'purchaseOrderLineId'], { unique: true })
export class InvoiceMatchRunLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi InvoiceMatchRunLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi InvoiceMatchRunLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường invoiceMatchRunId.',
    name: 'invoice_match_run_id',
    type: 'uuid',
  })
  invoiceMatchRunId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderLineId.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị của trường poQuantity trong bản ghi InvoiceMatchRunLine.',
    name: 'po_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  poQuantity!: string;

  @Column({
    comment:
      'Giá trị của trường poUnitPrice trong bản ghi InvoiceMatchRunLine.',
    name: 'po_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  poUnitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường grnQuantityAccepted trong bản ghi InvoiceMatchRunLine.',
    name: 'grn_quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  grnQuantityAccepted!: string;

  @Column({
    comment:
      'Giá trị của trường invoiceQuantity trong bản ghi InvoiceMatchRunLine.',
    name: 'invoice_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  invoiceQuantity!: string | null;

  @Column({
    comment:
      'Giá trị của trường invoiceUnitPrice trong bản ghi InvoiceMatchRunLine.',
    name: 'invoice_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  invoiceUnitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường quantityMatch trong bản ghi InvoiceMatchRunLine.',
    name: 'quantity_match',
    type: 'boolean',
  })
  quantityMatch!: boolean;

  @Column({
    comment: 'Giá trị của trường priceMatch trong bản ghi InvoiceMatchRunLine.',
    name: 'price_match',
    type: 'boolean',
  })
  priceMatch!: boolean;

  @Column({
    comment:
      'Giá trị của trường exceptionReason trong bản ghi InvoiceMatchRunLine.',
    name: 'exception_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  exceptionReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi InvoiceMatchRunLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
