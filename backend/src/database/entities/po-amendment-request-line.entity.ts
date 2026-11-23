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
    comment: 'Định danh duy nhất của po amendment request line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu po amendment request line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh po amendment request liên quan.',
    name: 'po_amendment_request_id',
    type: 'uuid',
  })
  poAmendmentRequestId!: string;

  @Column({
    comment: 'Định danh purchase order line liên quan.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Giá trị baseline quantity của po amendment request line.',
    name: 'baseline_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  baselineQuantity!: string;

  @Column({
    comment: 'Giá trị baseline unit price của po amendment request line.',
    name: 'baseline_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineUnitPrice!: string;

  @Column({
    comment: 'Giá trị baseline line total của po amendment request line.',
    name: 'baseline_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineLineTotal!: string;

  @Column({
    comment: 'Giá trị proposed quantity của po amendment request line.',
    name: 'proposed_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  proposedQuantity!: string;

  @Column({
    comment: 'Giá trị proposed unit price của po amendment request line.',
    name: 'proposed_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedUnitPrice!: string;

  @Column({
    comment: 'Giá trị proposed line total của po amendment request line.',
    name: 'proposed_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedLineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo po amendment request line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
