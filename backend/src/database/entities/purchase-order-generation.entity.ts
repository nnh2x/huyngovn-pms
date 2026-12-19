import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_generations' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['tenantId', 'awardId'], { unique: true })
export class PurchaseOrderGeneration {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của lần tạo đơn mua hàng.',
  })
  id!: string;

  @Column({ name: 'source_type', type: 'varchar', length: 8, default: 'rfq' })
  sourceType!: 'rfq' | 'pr';

  @Column({
    name: 'source_purchase_requisition_id',
    type: 'uuid',
    nullable: true,
  })
  sourcePurchaseRequisitionId!: string | null;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của lần tạo đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh sự kiện tìm nguồn cung của lần tạo đơn mua hàng.',
    name: 'sourcing_event_id',
    type: 'uuid',
    nullable: true,
  })
  sourcingEventId!: string | null;

  @Column({
    comment: 'Định danh quyết định trao thầu của lần tạo đơn mua hàng.',
    name: 'award_id',
    type: 'uuid',
    nullable: true,
  })
  awardId!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Định danh địa điểm giao nhận của lần tạo đơn mua hàng.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment: 'Điều khoản và thời hạn thanh toán đã thỏa thuận.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên lần tạo đơn mua hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo lần tạo đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
