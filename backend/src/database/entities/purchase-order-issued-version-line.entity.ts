import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_issued_version_lines' })
@Index(['issuedVersionId', 'lineNumber'], { unique: true })
export class PurchaseOrderIssuedVersionLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của purchase order issued version line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu purchase order issued version line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh issued version liên quan.',
    name: 'issued_version_id',
    type: 'uuid',
  })
  issuedVersionId!: string;

  @Column({
    comment: 'Giá trị line number của purchase order issued version line.',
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
    comment: 'Giá trị unit price của purchase order issued version line.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị tax amount của purchase order issued version line.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment: 'Giá trị line total của purchase order issued version line.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @Column({
    comment: 'Giá trị quantity của purchase order issued version line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase order issued version line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
