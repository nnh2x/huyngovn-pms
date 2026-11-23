import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoConfirmationActorRole = 'supplier' | 'buyer';
export type PoConfirmationEventType =
  'acknowledge' | 'reject' | 'request_date_change' | 'buyer_response';

@Entity({ name: 'purchase_order_confirmation_events' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['purchaseOrderId', 'createdAt'])
export class PurchaseOrderConfirmationEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phản hồi xác nhận đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của phản hồi xác nhận đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của phản hồi xác nhận đơn mua hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Vai trò nghiệp vụ của người thực hiện sự kiện.',
    name: 'actor_role',
    type: 'varchar',
    length: 16,
  })
  actorRole!: PoConfirmationActorRole;

  @Column({
    comment:
      'Định danh người dùng thực hiện sự kiện của phản hồi xác nhận đơn mua hàng.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: PoConfirmationEventType;

  @Column({
    comment: 'Nội dung mô tả chi tiết của sự kiện hoặc phản hồi.',
    type: 'text',
    nullable: true,
  })
  message!: string | null;

  @Column({
    comment: 'Ngày giao hàng mới do nhà cung cấp đề xuất.',
    name: 'proposed_delivery_date',
    type: 'date',
    nullable: true,
  })
  proposedDeliveryDate!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phản hồi xác nhận đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
