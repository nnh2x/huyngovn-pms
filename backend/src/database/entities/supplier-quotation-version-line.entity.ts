import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_quotation_version_lines' })
@Index(['supplierQuotationVersionId', 'sourcingEventLineId'], { unique: true })
export class SupplierQuotationVersionLine {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'supplier_quotation_version_id', type: 'uuid' })
  supplierQuotationVersionId!: string;

  @Column({ name: 'sourcing_event_line_id', type: 'uuid' })
  sourcingEventLineId!: string;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  quantity!: string | null;

  @Column({ name: 'unit_price', type: 'decimal', precision: 18, scale: 2 })
  unitPrice!: string;

  @Column({
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  taxAmount!: string;

  @Column({ name: 'line_total', type: 'decimal', precision: 18, scale: 2 })
  lineTotal!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
