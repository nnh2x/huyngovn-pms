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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của purchase order line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu purchase order line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Giá trị line number của purchase order line.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment: 'Định danh purchase requisition line liên quan.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Định danh sourcing event line liên quan.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Định danh sourcing event award line liên quan.',
    name: 'sourcing_event_award_line_id',
    type: 'uuid',
  })
  sourcingEventAwardLineId!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh supplier quotation line liên quan.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
  })
  supplierQuotationLineId!: string;

  @Column({
    comment: 'Giá trị unit price của purchase order line.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị tax amount của purchase order line.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị line total của purchase order line.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @Column({
    comment: 'Giá trị quantity của purchase order line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase order line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
