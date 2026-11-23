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
    comment: 'Định danh duy nhất của bản ghi SourcingEventAwardLine.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SourcingEventAwardLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường awardId.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventLineId.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationLineId.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
  })
  supplierQuotationLineId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierTenantId.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseRequisitionLineId.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment:
      'Giá trị của trường awardedAmount trong bản ghi SourcingEventAwardLine.',
    name: 'awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  awardedAmount!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SourcingEventAwardLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
