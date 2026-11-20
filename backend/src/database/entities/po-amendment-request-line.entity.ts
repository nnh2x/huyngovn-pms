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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'po_amendment_request_id', type: 'uuid' })
  poAmendmentRequestId!: string;

  @Column({ name: 'purchase_order_line_id', type: 'uuid' })
  purchaseOrderLineId!: string;

  @Column({
    name: 'baseline_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  baselineQuantity!: string;

  @Column({
    name: 'baseline_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineUnitPrice!: string;

  @Column({
    name: 'baseline_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineLineTotal!: string;

  @Column({
    name: 'proposed_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  proposedQuantity!: string;

  @Column({
    name: 'proposed_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedUnitPrice!: string;

  @Column({
    name: 'proposed_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedLineTotal!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
