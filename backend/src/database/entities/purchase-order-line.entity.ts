import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_lines' })
@Index(['sourcingEventAwardLineId'], { unique: true })
@Index(['purchaseOrderId', 'lineNumber'], { unique: true })
export class PurchaseOrderLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dòng đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của dòng đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của dòng đơn mua hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Số thứ tự của dòng trong chứng từ.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment: 'Định danh dòng yêu cầu mua hàng của dòng đơn mua hàng.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Định danh dòng sự kiện tìm nguồn cung của dòng đơn mua hàng.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
    nullable: true,
  })
  sourcingEventLineId!: string | null;

  @Column({
    comment: 'Định danh dòng trao thầu của dòng đơn mua hàng.',
    name: 'sourcing_event_award_line_id',
    type: 'uuid',
    nullable: true,
  })
  sourcingEventAwardLineId!: string | null;

  @Column({
    comment: 'Định danh báo giá nhà cung cấp của dòng đơn mua hàng.',
    name: 'supplier_quotation_id',
    type: 'uuid',
    nullable: true,
  })
  supplierQuotationId!: string | null;

  @Column({
    comment: 'Định danh dòng báo giá của dòng đơn mua hàng.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
    nullable: true,
  })
  supplierQuotationLineId!: string | null;

  @Column({
    comment: 'Đơn giá chưa thuế của một đơn vị hàng hóa hoặc dịch vụ.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    name: 'shipping_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  shippingAmount!: string;

  @Column({
    comment: 'Giá trị tiền tax của dòng đơn mua hàng.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({
    comment:
      'Thành tiền của dòng, được tính từ số lượng, đơn giá và các điều chỉnh liên quan.',
    name: 'line_total',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  lineTotal!: string;

  @Column({
    comment: 'Số lượng hàng hóa hoặc dịch vụ của dòng chứng từ.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
