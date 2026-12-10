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
import { SupplierQuotationNegotiationResponse } from './supplier-quotation-negotiation-response.entity';

/**
 * Per-delivery-point detail of a supplier negotiation response:
 * the buyer's target fee snapshot and the supplier's counter fee
 * (null counter fee on an accepted response means the target fee
 * was accepted as-is).
 */
@Entity({ name: 'supplier_quotation_negotiation_response_delivery_fees' })
@Index(['responseId', 'deliveryLocationId'], { unique: true })
export class SupplierQuotationNegotiationResponseDeliveryFee {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của một dòng phí vận chuyển trong phản hồi đàm phán theo điểm giao.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu (nhà cung cấp) của dòng phí vận chuyển phản hồi.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh phản hồi đàm phán chứa dòng phí vận chuyển này.',
    name: 'response_id',
    type: 'uuid',
  })
  responseId!: string;

  @ManyToOne(() => SupplierQuotationNegotiationResponse, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'response_id' })
  response!: SupplierQuotationNegotiationResponse;

  @Column({
    comment: 'Định danh điểm giao hàng được phản hồi phí vận chuyển.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @Column({
    comment: 'Snapshot mã điểm giao tại thời điểm phản hồi đàm phán.',
    name: 'delivery_location_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  deliveryLocationCode!: string | null;

  @Column({
    comment: 'Snapshot tên điểm giao tại thời điểm phản hồi đàm phán.',
    name: 'delivery_location_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  deliveryLocationName!: string | null;

  @Column({
    comment: 'Snapshot địa chỉ điểm giao tại thời điểm phản hồi đàm phán.',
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
      'Phí vận chuyển mục tiêu bên mua đề xuất cho điểm giao này; để trống nếu bên mua không đề xuất phí cho điểm này.',
    name: 'target_fee_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  targetFeeAmount!: string | null;

  @Column({
    comment:
      'Phí vận chuyển phản đề xuất của nhà cung cấp; để trống khi chấp nhận phí mục tiêu của bên mua.',
    name: 'counter_fee_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  counterFeeAmount!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm ghi nhận dòng phí vận chuyển trong phản hồi đàm phán.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật dòng phí vận chuyển trong phản hồi đàm phán gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
