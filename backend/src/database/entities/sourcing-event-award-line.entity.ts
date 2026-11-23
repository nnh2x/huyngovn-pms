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
    comment: 'Định danh duy nhất của sourcing event award line.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu sourcing event award line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh award liên quan.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment: 'Định danh sourcing event line liên quan.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh supplier quotation line liên quan.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
  })
  supplierQuotationLineId!: string;

  @Column({
    comment: 'Định danh supplier tenant liên quan.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh purchase requisition line liên quan.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Giá trị awarded amount của sourcing event award line.',
    name: 'awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  awardedAmount!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sourcing event award line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
