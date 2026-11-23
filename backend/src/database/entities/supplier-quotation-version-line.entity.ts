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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của supplier quotation version line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh supplier quotation version liên quan.',
    name: 'supplier_quotation_version_id',
    type: 'uuid',
  })
  supplierQuotationVersionId!: string;

  @Column({
    comment: 'Định danh sourcing event line liên quan.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Giá trị quantity của supplier quotation version line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Giá trị unit price của supplier quotation version line.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị tax amount của supplier quotation version line.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị line total của supplier quotation version line.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation version line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
