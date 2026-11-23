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
    comment: 'Định danh duy nhất của supplier quotation line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu supplier quotation line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh sourcing event line liên quan.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Giá trị quantity của supplier quotation line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Giá trị unit price của supplier quotation line.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị tax amount của supplier quotation line.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị line total của supplier quotation line.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
