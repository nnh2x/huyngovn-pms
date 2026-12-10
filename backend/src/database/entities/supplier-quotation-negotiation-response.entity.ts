import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { SupplierQuotationNegotiation } from './supplier-quotation-negotiation.entity';

/**
 * The supplier's response to one buyer negotiation round (per quoted
 * line): either accepting the buyer's target prices or countering
 * with their own unit price / delivery fees. Together with the
 * negotiation rounds this forms the recorded negotiation history.
 */
@Entity({ name: 'supplier_quotation_negotiation_responses' })
@Index(['negotiationId'], { unique: true })
export class SupplierQuotationNegotiationResponse {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một phản hồi đàm phán từ nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu (nhà cung cấp) của phản hồi đàm phán.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh vòng đàm phán của bên mua được phản hồi.',
    name: 'negotiation_id',
    type: 'uuid',
  })
  negotiationId!: string;

  @ManyToOne(() => SupplierQuotationNegotiation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'negotiation_id' })
  negotiation!: SupplierQuotationNegotiation;

  @Column({
    comment: 'Định danh báo giá chứa dòng hàng được phản hồi đàm phán.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh dòng sự kiện tìm nguồn được phản hồi đàm phán.',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment:
      'Nhà cung cấp chấp nhận toàn bộ giá mục tiêu bên mua đề xuất cho dòng hàng này (đơn giá và phí vận chuyển).',
    name: 'accepted_target',
    type: 'boolean',
    default: false,
  })
  acceptedTarget!: boolean;

  @Column({
    comment:
      'Đơn giá phản đề xuất của nhà cung cấp; để trống khi chấp nhận giá mục tiêu hoặc chỉ phản đề xuất phí vận chuyển.',
    name: 'counter_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  counterUnitPrice!: string | null;

  @Column({
    comment: 'Ghi chú phản hồi đàm phán của nhà cung cấp gửi bên mua.',
    name: 'note',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  note!: string | null;

  @Column({
    comment: 'Định danh người dùng nhà cung cấp tạo phản hồi đàm phán.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm nhà cung cấp gửi phản hồi đàm phán.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phản hồi đàm phán gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
