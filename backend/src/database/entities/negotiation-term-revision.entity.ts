import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { jsonColumnType, timestampColumnType } from '../column-types';

export type NegotiationTermType = 'payment' | 'delivery';
export type NegotiationTermRevisionStatus =
  'pending' | 'accepted' | 'rejected' | 'countered';

/**
 * One negotiated commercial-term field between buyer and supplier.
 * Values are JSON snapshots of the field value (term id snapshot,
 * schedule list, lead time, flags...) so history survives master-data
 * changes; the previous round rows are never overwritten.
 */
@Entity({ name: 'negotiation_term_revisions' })
export class NegotiationTermRevision {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi đàm phán điều khoản.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh báo giá của Supplier thuộc vòng đàm phán.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Index()
  @Column({
    comment:
      'Định danh vòng đàm phán (supplier_quotation_negotiations) liên kết; null nếu đàm phán điều khoản ngoài vòng giá hiện có.',
    name: 'negotiation_id',
    type: 'uuid',
    nullable: true,
  })
  negotiationId!: string | null;

  @Column({
    comment: 'Loại điều khoản: payment (thanh toán) hoặc delivery (giao hàng).',
    name: 'term_type',
    type: 'varchar',
    length: 16,
  })
  termType!: NegotiationTermType;

  @Column({
    comment:
      'Trường điều khoản được đàm phán (ví dụ paymentTerm, paymentSchedule, leadTimeDays).',
    name: 'field_key',
    type: 'varchar',
    length: 64,
  })
  fieldKey!: string;

  @Column({
    comment: 'Giá trị điều khoản ban đầu của Supplier khi nộp báo giá.',
    name: 'initial_value',
    type: jsonColumnType,
    nullable: true,
  })
  initialValue!: unknown;

  @Column({
    comment:
      'Giá trị Supplier đề xuất (Deviation) hoặc phản đề xuất ở các vòng sau.',
    name: 'supplier_proposed_value',
    type: jsonColumnType,
    nullable: true,
  })
  supplierProposedValue!: unknown;

  @Column({
    comment: 'Giá trị Buyer đề xuất trong vòng đàm phán.',
    name: 'buyer_proposed_value',
    type: jsonColumnType,
    nullable: true,
  })
  buyerProposedValue!: unknown;

  @Column({
    comment:
      'Giá trị đã thống nhất cuối cùng giữa hai bên (null khi chưa thống nhất).',
    name: 'agreed_value',
    type: jsonColumnType,
    nullable: true,
  })
  agreedValue!: unknown;

  @Column({
    comment: 'Trạng thái xử lý: pending, accepted, rejected hoặc countered.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: NegotiationTermRevisionStatus;

  @Column({
    comment: 'Ghi chú của vòng đàm phán điều khoản.',
    type: 'text',
    nullable: true,
  })
  remark!: string | null;

  @Column({
    comment: 'Người dùng tạo bản ghi đàm phán.',
    name: 'created_by',
    type: 'uuid',
    nullable: true,
  })
  createdBy!: string | null;

  @Column({
    comment: 'Người dùng cập nhật bản ghi gần nhất.',
    name: 'updated_by',
    type: 'uuid',
    nullable: true,
  })
  updatedBy!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
