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
    comment: 'Định danh duy nhất của dòng đề nghị sửa đổi đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của dòng đề nghị sửa đổi đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh đề nghị sửa đổi đơn mua hàng của dòng đề nghị sửa đổi đơn mua hàng.',
    name: 'po_amendment_request_id',
    type: 'uuid',
  })
  poAmendmentRequestId!: string;

  @Column({
    comment:
      'Định danh dòng đơn mua hàng của dòng đề nghị sửa đổi đơn mua hàng.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Số lượng trên PO trước khi sửa đổi.',
    name: 'baseline_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  baselineQuantity!: string;

  @Column({
    comment: 'Đơn giá trên PO trước khi sửa đổi.',
    name: 'baseline_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineUnitPrice!: string;

  @Column({
    comment: 'Thành tiền của dòng PO trước khi sửa đổi.',
    name: 'baseline_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  baselineLineTotal!: string;

  @Column({
    comment: 'Số lượng mới được đề xuất sau sửa đổi.',
    name: 'proposed_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  proposedQuantity!: string;

  @Column({
    comment: 'Đơn giá mới được đề xuất sau sửa đổi.',
    name: 'proposed_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedUnitPrice!: string;

  @Column({
    comment: 'Thành tiền mới của dòng PO sau sửa đổi đề xuất.',
    name: 'proposed_line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  proposedLineTotal!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng đề nghị sửa đổi đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
