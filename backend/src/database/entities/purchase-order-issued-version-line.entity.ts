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
    comment: 'Định danh duy nhất của bản ghi PurchaseOrderIssuedVersionLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseOrderIssuedVersionLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường issuedVersionId.',
    name: 'issued_version_id',
    type: 'uuid',
  })
  issuedVersionId!: string;

  @Column({
    comment:
      'Giá trị của trường lineNumber trong bản ghi PurchaseOrderIssuedVersionLine.',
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
      'Giá trị của trường unitPrice trong bản ghi PurchaseOrderIssuedVersionLine.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment:
      'Giá trị của trường taxAmount trong bản ghi PurchaseOrderIssuedVersionLine.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment:
      'Giá trị của trường lineTotal trong bản ghi PurchaseOrderIssuedVersionLine.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @Column({
    comment:
      'Giá trị của trường quantity trong bản ghi PurchaseOrderIssuedVersionLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseOrderIssuedVersionLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
