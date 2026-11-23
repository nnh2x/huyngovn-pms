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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của supplier quotation.',
  })
  id!: string;

  @Column({
    comment: 'Định danh buyer tenant liên quan.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment: 'Định danh supplier tenant liên quan.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Định danh sourcing event liên quan.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Định danh sourcing event supplier invitation liên quan.',
    name: 'sourcing_event_supplier_invitation_id',
    type: 'uuid',
  })
  sourcingEventSupplierInvitationId!: string;

  @Column({
    comment: 'Giá trị document number của supplier quotation.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của supplier quotation.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SupplierQuotationStatus;

  @Column({
    comment: 'Giá trị currency của supplier quotation.',
    type: 'varchar',
    length: 3,
    default: 'VND',
  })
  currency!: string;

  @Column({
    comment: 'Giá trị validity date của supplier quotation.',
    name: 'validity_date',
    type: 'date',
  })
  validityDate!: string;

  @Column({
    comment: 'Giá trị lead time days của supplier quotation.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment: 'Giá trị total amount của supplier quotation.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAmount!: string;

  @Column({
    comment: 'Giá trị submit idempotency key của supplier quotation.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác submitted trên supplier quotation.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên supplier quotation.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @Column({
    comment: 'Giá trị revision number của supplier quotation.',
    name: 'revision_number',
    type: 'int',
    default: 0,
  })
  revisionNumber!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật supplier quotation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
