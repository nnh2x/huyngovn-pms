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
    comment: 'Định danh duy nhất của bản ghi GoodsReceipt.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi GoodsReceipt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường deliveryShipmentId.',
    name: 'delivery_shipment_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryShipmentId!: string | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường deliveryLocationId.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @Column({
    comment: 'Giá trị của trường documentNumber trong bản ghi GoodsReceipt.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi GoodsReceipt.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: GoodsReceiptStatus;

  @Column({
    comment:
      'Giá trị của trường createIdempotencyKey trong bản ghi GoodsReceipt.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  createIdempotencyKey!: string | null;

  @Column({
    comment:
      'Giá trị của trường postIdempotencyKey trong bản ghi GoodsReceipt.',
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường postedAt.',
    name: 'posted_at',
    type: timestampColumnType,
    nullable: true,
  })
  postedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường postedByUserId.',
    name: 'posted_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  postedByUserId!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi GoodsReceipt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi GoodsReceipt gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
