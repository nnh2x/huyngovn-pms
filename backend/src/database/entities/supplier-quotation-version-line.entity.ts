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
    comment: 'Định danh duy nhất của dòng của phiên bản báo giá.',
  })
  id!: string;

  @Column({
    comment: 'Định danh phiên bản báo giá của dòng của phiên bản báo giá.',
    name: 'supplier_quotation_version_id',
    type: 'uuid',
  })
  supplierQuotationVersionId!: string;

  @Column({
    comment:
      'Định danh dòng sự kiện tìm nguồn cung của dòng của phiên bản báo giá.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Số lượng hàng hóa hoặc dịch vụ của dòng chứng từ.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Đơn giá chưa thuế của một đơn vị hàng hóa hoặc dịch vụ.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment: 'Giá trị tiền tax của dòng của phiên bản báo giá.',
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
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
    comment:
      'Ngày cần hàng do Supplier khai báo/xác nhận cho dòng báo giá khi chào giá; bắt buộc trước khi nộp báo giá.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment:
      'Ngày giao hàng dự kiến của dòng tại thời điểm chốt phiên bản báo giá; tùy chọn.',
    name: 'expected_delivery_date',
    type: 'date',
    nullable: true,
  })
  expectedDeliveryDate!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng của phiên bản báo giá.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
