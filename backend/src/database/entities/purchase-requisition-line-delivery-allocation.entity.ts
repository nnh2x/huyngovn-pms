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
import { DeliveryLocation } from './delivery-location.entity';
import { PurchaseRequisitionLine } from './purchase-requisition-line.entity';

/**
 * One delivery-point split of a purchase requisition line: how much
 * quantity of the line is to be delivered to a specific warehouse.
 * The splits of a line sum to the line quantity; the delivery-charge
 * line itself never carries splits. Rows are deleted with their
 * parent line (cascade) and a location in use by a split cannot be
 * removed from the delivery-location directory.
 */
@Entity({ name: 'purchase_requisition_line_delivery_allocations' })
@Index(['purchaseRequisitionLineId', 'deliveryLocationId'], {
  unique: true,
})
export class PurchaseRequisitionLineDeliveryAllocation {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một phân bổ giao hàng theo điểm giao.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của phân bổ giao hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh dòng yêu cầu mua hàng được phân bổ giao.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @ManyToOne(
    () => PurchaseRequisitionLine,
    (line) => line.deliveryAllocations,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'purchase_requisition_line_id' })
  line!: PurchaseRequisitionLine;

  @Column({
    comment: 'Định danh kho giao (điểm giao hàng) nhận phần số lượng này.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @ManyToOne(() => DeliveryLocation)
  @JoinColumn({ name: 'delivery_location_id' })
  deliveryLocation!: DeliveryLocation;

  @Column({
    comment:
      'Số lượng của dòng được giao tại điểm giao này (các phân bổ của một dòng cộng lại bằng số lượng của dòng).',
    type: 'decimal',
    precision: 18,
    scale: 4,
  })
  quantity!: string;

  @Column({
    comment:
      'Phí giao hàng cho phần số lượng này tại điểm giao (mỗi phân bổ item × điểm giao sinh một dòng phí giao hàng riêng trên PR).',
    name: 'delivery_fee_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0.00',
  })
  deliveryFeeAmount!: string;

  @Column({
    comment:
      'Snapshot mã điểm giao tại thời điểm tạo phân bổ giao hàng; không đổi khi danh mục điểm giao thay đổi sau này.',
    name: 'delivery_location_code',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  deliveryLocationCode!: string | null;

  @Column({
    comment:
      'Snapshot tên điểm giao tại thời điểm tạo phân bổ giao hàng; không đổi khi danh mục điểm giao thay đổi sau này.',
    name: 'delivery_location_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  deliveryLocationName!: string | null;

  @Column({
    comment:
      'Snapshot địa chỉ điểm giao tại thời điểm tạo phân bổ giao hàng; supplier dùng địa chỉ này để tính chi phí giao hàng khi báo giá, không đổi khi danh mục điểm giao thay đổi sau này.',
    name: 'delivery_address',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  deliveryAddress!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phân bổ giao hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phân bổ giao hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
