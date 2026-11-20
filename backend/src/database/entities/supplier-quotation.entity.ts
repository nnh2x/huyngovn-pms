import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SupplierQuotationStatus = 'draft' | 'submitted' | 'withdrawn';

@Entity({ name: 'supplier_quotations' })
@Index(['buyerTenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventSupplierInvitationId'], { unique: true })
export class SupplierQuotation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'buyer_tenant_id', type: 'uuid' })
  buyerTenantId!: string;

  @Column({ name: 'supplier_tenant_id', type: 'uuid' })
  supplierTenantId!: string;

  @Column({ name: 'sourcing_event_id', type: 'uuid' })
  sourcingEventId!: string;

  @Column({ name: 'sourcing_event_supplier_invitation_id', type: 'uuid' })
  sourcingEventSupplierInvitationId!: string;

  @Column({ name: 'document_number', type: 'varchar', length: 32 })
  documentNumber!: string;

  @Column({ type: 'varchar', length: 16, default: 'draft' })
  status!: SupplierQuotationStatus;

  @Column({ type: 'varchar', length: 3, default: 'VND' })
  currency!: string;

  @Column({ name: 'validity_date', type: 'date' })
  validityDate!: string;

  @Column({ name: 'lead_time_days', type: 'int', nullable: true })
  leadTimeDays!: number | null;

  @Column({
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({ name: 'submitted_at', type: timestampColumnType, nullable: true })
  submittedAt!: Date | null;

  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdByUserId!: string;

  @Column({ name: 'revision_number', type: 'int', default: 0 })
  revisionNumber!: number;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
