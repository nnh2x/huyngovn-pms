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
    comment:
      'Định danh duy nhất của dòng của phiên bản đơn mua hàng đã phát hành.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của dòng của phiên bản đơn mua hàng đã phát hành.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh phiên bản đơn mua hàng đã phát hành của dòng của phiên bản đơn mua hàng đã phát hành.',
    name: 'issued_version_id',
    type: 'uuid',
  })
  issuedVersionId!: string;

  @Column({
    comment: 'Số thứ tự của dòng trong chứng từ.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment:
      'Định danh dòng yêu cầu mua hàng của dòng của phiên bản đơn mua hàng đã phát hành.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Đơn giá chưa thuế của một đơn vị hàng hóa hoặc dịch vụ.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  unitPrice!: string;

  @Column({
    comment:
      'Giá trị tiền tax của dòng của phiên bản đơn mua hàng đã phát hành.',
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
    comment: 'Thời điểm tạo dòng của phiên bản đơn mua hàng đã phát hành.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
