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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'award_id', type: 'uuid' })
  awardId!: string;

  @Column({ name: 'sourcing_event_line_id', type: 'uuid' })
  sourcingEventLineId!: string;

  @Column({ name: 'supplier_quotation_id', type: 'uuid' })
  supplierQuotationId!: string;

  @Column({ name: 'supplier_quotation_line_id', type: 'uuid' })
  supplierQuotationLineId!: string;

  @Column({ name: 'supplier_tenant_id', type: 'uuid' })
  supplierTenantId!: string;

  @Column({ name: 'purchase_requisition_line_id', type: 'uuid' })
  purchaseRequisitionLineId!: string;

  @Column({ name: 'awarded_amount', type: 'decimal', precision: 18, scale: 2 })
  awardedAmount!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
