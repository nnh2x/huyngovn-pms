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

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng trao thầu.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
