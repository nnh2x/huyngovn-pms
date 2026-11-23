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
    comment: 'Định danh duy nhất của bản ghi SupplierQuotationVersionLine.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationVersionId.',
    name: 'supplier_quotation_version_id',
    type: 'uuid',
  })
  supplierQuotationVersionId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventLineId.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment:
      'Giá trị của trường quantity trong bản ghi SupplierQuotationVersionLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment:
      'Giá trị của trường unitPrice trong bản ghi SupplierQuotationVersionLine.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường taxAmount trong bản ghi SupplierQuotationVersionLine.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  taxAmount!: string;

  @Column({
    comment:
      'Giá trị của trường lineTotal trong bản ghi SupplierQuotationVersionLine.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotationVersionLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
