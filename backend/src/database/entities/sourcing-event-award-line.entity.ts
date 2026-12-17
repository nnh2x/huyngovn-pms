import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'sourcing_event_award_lines' })
@Index(['awardId', 'sourcingEventLineId', 'supplierQuotationLineId'], {
  unique: true,
})
export class SourcingEventAwardLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dòng trao thầu.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của dòng trao thầu.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh quyết định trao thầu của dòng trao thầu.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment: 'Định danh dòng sự kiện tìm nguồn cung của dòng trao thầu.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Định danh báo giá nhà cung cấp của dòng trao thầu.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh dòng báo giá của dòng trao thầu.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
  })
  supplierQuotationLineId!: string;

  @Column({
    comment: 'Định danh tenant của nhà cung cấp của dòng trao thầu.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh dòng yêu cầu mua hàng của dòng trao thầu.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Số tiền được trao cho nhà cung cấp ở dòng trao thầu.',
    name: 'awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  awardedAmount!: string;

  @Column({
    comment:
      'Lý do Buyer chọn NCC cho dòng này, bắt buộc khi lựa chọn khác khuyến nghị hệ thống (override).',
    name: 'selection_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  selectionReason!: string | null;

  @Column({
    comment:
      'Snapshot đơn giá tại thời điểm lưu draft/duyệt award; PO dùng snapshot này thay vì giá sống trên quotation.',
    name: 'unit_price_snapshot',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  unitPriceSnapshot!: string | null;

  @Column({
    comment: 'Snapshot tiền thuế của dòng báo giá tại thời điểm lưu award.',
    name: 'tax_amount_snapshot',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  taxAmountSnapshot!: string | null;

  @Column({
    comment: 'Snapshot số lượng của dòng báo giá tại thời điểm lưu award.',
    name: 'awarded_quantity',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  awardedQuantity!: string | null;

  @Column({
    comment:
      'Snapshot số ngày giao hàng của quotation tại thời điểm lưu award.',
    name: 'lead_time_days_snapshot',
    type: 'int',
    nullable: true,
  })
  leadTimeDaysSnapshot!: number | null;

  @Column({
    comment: 'Snapshot revision của quotation tại thời điểm lưu award.',
    name: 'quotation_revision_number',
    type: 'int',
    nullable: true,
  })
  quotationRevisionNumber!: number | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng trao thầu.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
