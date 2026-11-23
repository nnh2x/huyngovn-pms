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
    comment: 'Định danh duy nhất của bản ghi PurchaseOrderLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseOrderLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Giá trị của trường lineNumber trong bản ghi PurchaseOrderLine.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseRequisitionLineId.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventLineId.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventAwardLineId.',
    name: 'sourcing_event_award_line_id',
    type: 'uuid',
  })
  sourcingEventAwardLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationLineId.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
  })
  supplierQuotationLineId!: string;

  @Column({
    comment: 'Giá trị của trường unitPrice trong bản ghi PurchaseOrderLine.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị của trường taxAmount trong bản ghi PurchaseOrderLine.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị của trường lineTotal trong bản ghi PurchaseOrderLine.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @Column({
    comment: 'Giá trị của trường quantity trong bản ghi PurchaseOrderLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseOrderLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
