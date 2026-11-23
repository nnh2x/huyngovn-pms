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
    comment: 'Định danh duy nhất của goods receipt.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu goods receipt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Định danh delivery shipment liên quan.',
    name: 'delivery_shipment_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryShipmentId!: string | null;

  @Column({
    comment: 'Định danh delivery location liên quan.',
    name: 'delivery_location_id',
    type: 'uuid',
  })
  deliveryLocationId!: string;

  @Column({
    comment: 'Giá trị document number của goods receipt.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của goods receipt.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: GoodsReceiptStatus;

  @Column({
    comment: 'Giá trị create idempotency key của goods receipt.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  createIdempotencyKey!: string | null;

  @Column({
    comment: 'Giá trị post idempotency key của goods receipt.',
    name: 'post_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  postIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác posted trên goods receipt.',
    name: 'posted_at',
    type: timestampColumnType,
    nullable: true,
  })
  postedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác posted trên goods receipt.',
    name: 'posted_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  postedByUserId!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên goods receipt.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo goods receipt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật goods receipt gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
