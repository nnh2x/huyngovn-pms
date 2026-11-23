import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_quotation_lines' })
@Index(['supplierQuotationId', 'sourcingEventLineId'], { unique: true })
export class SupplierQuotationLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierQuotationLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SupplierQuotationLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventLineId.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Giá trị của trường quantity trong bản ghi SupplierQuotationLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment:
      'Giá trị của trường unitPrice trong bản ghi SupplierQuotationLine.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường taxAmount trong bản ghi SupplierQuotationLine.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment:
      'Giá trị của trường lineTotal trong bản ghi SupplierQuotationLine.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotationLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
