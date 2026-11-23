import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'invoice_match_run_lines' })
@Index(['invoiceMatchRunId', 'purchaseOrderLineId'], { unique: true })
export class InvoiceMatchRunLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của kết quả đối soát từng dòng hóa đơn.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của kết quả đối soát từng dòng hóa đơn.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh lần đối soát hóa đơn của kết quả đối soát từng dòng hóa đơn.',
    name: 'invoice_match_run_id',
    type: 'uuid',
  })
  invoiceMatchRunId!: string;

  @Column({
    comment:
      'Định danh dòng đơn mua hàng của kết quả đối soát từng dòng hóa đơn.',
    name: 'purchase_order_line_id',
    type: 'uuid',
  })
  purchaseOrderLineId!: string;

  @Column({
    comment: 'Số lượng đặt mua trên dòng PO dùng làm cơ sở đối soát.',
    name: 'po_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  poQuantity!: string;

  @Column({
    comment: 'Đơn giá trên PO dùng làm cơ sở đối soát.',
    name: 'po_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  poUnitPrice!: string;

  @Column({
    comment:
      'Số lượng đã nhập và được chấp nhận trên GRN, dùng để đối soát hóa đơn.',
    name: 'grn_quantity_accepted',
    type: 'decimal',
    precision: 18,
    scale: 4,
    default: '0',
  })
  grnQuantityAccepted!: string;

  @Column({
    comment: 'Số lượng nhà cung cấp xuất trên hóa đơn.',
    name: 'invoice_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  invoiceQuantity!: string | null;

  @Column({
    comment: 'Đơn giá nhà cung cấp ghi trên hóa đơn.',
    name: 'invoice_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  invoiceUnitPrice!: string;

  @Column({
    comment:
      'Cho biết số lượng hóa đơn có nằm trong số lượng đã nhận hay không.',
    name: 'quantity_match',
    type: 'boolean',
  })
  quantityMatch!: boolean;

  @Column({
    comment: 'Cho biết đơn giá hóa đơn có khớp đơn giá đơn mua hàng hay không.',
    name: 'price_match',
    type: 'boolean',
  })
  priceMatch!: boolean;

  @Column({
    comment: 'Lý do dòng hóa đơn không đạt điều kiện đối soát.',
    name: 'exception_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  exceptionReason!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo kết quả đối soát từng dòng hóa đơn.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
