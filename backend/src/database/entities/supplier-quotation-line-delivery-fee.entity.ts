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
import { SupplierQuotationLine } from './supplier-quotation-line.entity';

/**
 * Supplier-quoted delivery fee for one allocation (goods line x
 * delivery point) of a quotation line. Delivery is flagged on the PR
 * and split per point on its allocations; the fee itself is recorded
 * here, at quotation time, per point. Snapshot fields freeze the
 * point code/name/address the supplier priced against.
 */
@Entity({ name: 'supplier_quotation_line_delivery_fees' })
@Index(['supplierQuotationLineId', 'deliveryLocationId'], { unique: true })
export class SupplierQuotationLineDeliveryFee {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của một dòng phí giao hàng theo điểm giao trong báo giá.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của phí giao hàng theo điểm giao.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh dòng báo giá được tính phí giao hàng.',
    name: 'supplier_quotation_line_id',
    type: 'uuid',
  })
  supplierQuotationLineId!: string;

  @ManyToOne(() => SupplierQuotationLine, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplier_quotation_line_id' })
  quotationLine!: SupplierQuotationLine;

  @Column({
    comment: 'Định danh điểm giao hàng nhận phần phí giao này.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @Column({
    comment: 'Snapshot mã điểm giao tại thời điểm ghi nhận báo giá.',
    name: 'delivery_location_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  deliveryLocationCode!: string | null;

  @Column({
    comment: 'Snapshot tên điểm giao tại thời điểm ghi nhận báo giá.',
    name: 'delivery_location_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  deliveryLocationName!: string | null;

  @Column({
    comment: 'Snapshot địa chỉ điểm giao tại thời điểm ghi nhận báo giá.',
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
      'Phí giao hàng nhà cung cấp báo cho phần số lượng tại điểm giao này.',
    name: 'fee_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  feeAmount!: string;

  @CreateDateColumn({
    comment: 'Thời điểm ghi nhận phí giao hàng theo điểm giao.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phí giao hàng theo điểm giao gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
