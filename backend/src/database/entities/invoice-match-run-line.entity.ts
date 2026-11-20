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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'invoice_match_run_id', type: 'uuid' })
  invoiceMatchRunId!: string;

  @Column({ name: 'purchase_order_line_id', type: 'uuid' })
  purchaseOrderLineId!: string;

  @Column({ name: 'po_quantity', type: 'decimal', precision: 18, scale: 4 })
  poQuantity!: string;

  @Column({ name: 'po_unit_price', type: 'decimal', precision: 18, scale: 2 })
  poUnitPrice!: string;

  @Column({
    name: 'grn_quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  grnQuantityAccepted!: string;

  @Column({
    name: 'invoice_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  invoiceQuantity!: string | null;

  @Column({
    name: 'invoice_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  invoiceUnitPrice!: string;

  @Column({ name: 'quantity_match', type: 'boolean' })
  quantityMatch!: boolean;

  @Column({ name: 'price_match', type: 'boolean' })
  priceMatch!: boolean;

  @Column({
    name: 'exception_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  exceptionReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
