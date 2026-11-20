import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_lines' })
@Index(['sourcingEventAwardLineId'], { unique: true })
@Index(['purchaseOrderId', 'lineNumber'], { unique: true })
export class PurchaseOrderLine {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_order_id', type: 'uuid' })
  purchaseOrderId!: string;

  @Column({ name: 'line_number', type: 'int' })
  lineNumber!: number;

  @Column({ name: 'purchase_requisition_line_id', type: 'uuid' })
  purchaseRequisitionLineId!: string;

  @Column({ name: 'sourcing_event_line_id', type: 'uuid' })
  sourcingEventLineId!: string;

  @Column({ name: 'sourcing_event_award_line_id', type: 'uuid' })
  sourcingEventAwardLineId!: string;

  @Column({ name: 'supplier_quotation_id', type: 'uuid' })
  supplierQuotationId!: string;

  @Column({ name: 'supplier_quotation_line_id', type: 'uuid' })
  supplierQuotationLineId!: string;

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

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  quantity!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
