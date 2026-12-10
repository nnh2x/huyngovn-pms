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
 * Target delivery fee proposed by the buyer for one delivery point
 * within a negotiation round, snapped together with the fee the
 * supplier currently quoted for that point.
 */
@Entity({ name: 'supplier_quotation_negotiation_delivery_fees' })
@Index(['negotiationId', 'deliveryLocationId'], { unique: true })
export class SupplierQuotationNegotiationDeliveryFee {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của một dòng phí vận chuyển mục tiêu theo điểm giao trong đàm phán.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu (bên mua) của phí vận chuyển mục tiêu.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh vòng đàm phán chứa dòng phí vận chuyển mục tiêu này.',
    name: 'negotiation_id',
    type: 'uuid',
  })
  negotiationId!: string;

  @ManyToOne(() => SupplierQuotationNegotiation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'negotiation_id' })
  negotiation!: SupplierQuotationNegotiation;

  @Column({
    comment: 'Định danh điểm giao hàng được đề xuất phí vận chuyển mục tiêu.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @Column({
    comment: 'Snapshot mã điểm giao tại thời điểm đàm phán.',
    name: 'delivery_location_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  deliveryLocationCode!: string | null;

  @Column({
    comment: 'Snapshot tên điểm giao tại thời điểm đàm phán.',
    name: 'delivery_location_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  deliveryLocationName!: string | null;

  @Column({
    comment: 'Snapshot địa chỉ điểm giao tại thời điểm đàm phán.',
    name: 'delivery_address',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  deliveryAddress!: string | null;

  @Column({
    comment:
      'Số lượng của phân bổ được giao tại điểm giao này (snapshot từ phân bổ của PR).',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantity!: string;

  @Column({
    comment:
      'Phí vận chuyển nhà cung cấp đang báo cho điểm giao này tại thời điểm đàm phán.',
    name: 'current_fee_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  currentFeeAmount!: string | null;

  @Column({
    comment: 'Phí vận chuyển mục tiêu bên mua đề xuất cho điểm giao này.',
    name: 'target_fee_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  targetFeeAmount!: string;

  @CreateDateColumn({
    comment: 'Thời điểm ghi nhận phí vận chuyển mục tiêu theo điểm giao.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phí vận chuyển mục tiêu gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
