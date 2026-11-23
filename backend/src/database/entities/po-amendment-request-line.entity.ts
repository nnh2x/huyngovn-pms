import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'po_amendment_request_lines' })
@Index(['poAmendmentRequestId', 'purchaseOrderLineId'], { unique: true })
export class PoAmendmentRequestLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi PoAmendmentRequestLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PoAmendmentRequestLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường poAmendmentRequestId.',
    name: 'po_amendment_request_id',
    type: 'uuid',
  })
  poAmendmentRequestId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderLineId.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment:
      'Giá trị của trường baselineQuantity trong bản ghi PoAmendmentRequestLine.',
    name: 'baseline_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  baselineQuantity!: string;

  @Column({
    comment:
      'Giá trị của trường baselineUnitPrice trong bản ghi PoAmendmentRequestLine.',
    name: 'baseline_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineUnitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường baselineLineTotal trong bản ghi PoAmendmentRequestLine.',
    name: 'baseline_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineLineTotal!: string;

  @Column({
    comment:
      'Giá trị của trường proposedQuantity trong bản ghi PoAmendmentRequestLine.',
    name: 'proposed_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  proposedQuantity!: string;

  @Column({
    comment:
      'Giá trị của trường proposedUnitPrice trong bản ghi PoAmendmentRequestLine.',
    name: 'proposed_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedUnitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường proposedLineTotal trong bản ghi PoAmendmentRequestLine.',
    name: 'proposed_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedLineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PoAmendmentRequestLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
