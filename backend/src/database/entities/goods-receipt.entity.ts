import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type GoodsReceiptStatus = 'draft' | 'posted' | 'cancelled';

@Entity({ name: 'goods_receipts' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'postIdempotencyKey'], { unique: true })
export class GoodsReceipt {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiếu nhập hàng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của phiếu nhập hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của phiếu nhập hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Định danh chuyến giao hàng của phiếu nhập hàng.',
    name: 'delivery_shipment_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryShipmentId!: string | null;

  @Column({
    comment: 'Định danh địa điểm giao nhận của phiếu nhập hàng.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của phiếu nhập hàng.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: GoodsReceiptStatus;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác tạo mới trên phiếu nhập hàng.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  createIdempotencyKey!: string | null;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác ghi nhận chính thức trên phiếu nhập hàng.',
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác ghi nhận chính thức đối với phiếu nhập hàng.',
    name: 'posted_at',
    type: timestampColumnType,
    nullable: true,
  })
  postedAt!: Date | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác ghi nhận chính thức trên phiếu nhập hàng.',
    name: 'posted_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  postedByUserId!: string | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên phiếu nhập hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiếu nhập hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phiếu nhập hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
