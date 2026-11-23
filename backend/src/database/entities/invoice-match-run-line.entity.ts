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
    comment: 'Định danh duy nhất của invoice match run line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu invoice match run line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh invoice match run liên quan.',
    name: 'invoice_match_run_id',
    type: 'uuid',
  })
  invoiceMatchRunId!: string;

  @Column({
    comment: 'Định danh purchase order line liên quan.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị po quantity của invoice match run line.',
    name: 'po_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  poQuantity!: string;

  @Column({
    comment: 'Giá trị po unit price của invoice match run line.',
    name: 'po_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  poUnitPrice!: string;

  @Column({
    comment: 'Giá trị grn quantity accepted của invoice match run line.',
    name: 'grn_quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  grnQuantityAccepted!: string;

  @Column({
    comment: 'Giá trị invoice quantity của invoice match run line.',
    name: 'invoice_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  invoiceQuantity!: string | null;

  @Column({
    comment: 'Giá trị invoice unit price của invoice match run line.',
    name: 'invoice_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  invoiceUnitPrice!: string;

  @Column({
    comment: 'Giá trị quantity match của invoice match run line.',
    name: 'quantity_match',
    type: 'boolean',
  })
  quantityMatch!: boolean;

  @Column({
    comment: 'Giá trị price match của invoice match run line.',
    name: 'price_match',
    type: 'boolean',
  })
  priceMatch!: boolean;

  @Column({
    comment: 'Giá trị exception reason của invoice match run line.',
    name: 'exception_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  exceptionReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo invoice match run line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
