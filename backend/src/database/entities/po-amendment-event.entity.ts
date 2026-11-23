import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type PoAmendmentEventType =
  'submitted' | 'supplier_accept' | 'supplier_reject' | 'applied';

@Entity({ name: 'po_amendment_events' })
@Index(['idempotencyKey'], { unique: true })
export class PoAmendmentEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sự kiện sửa đổi đơn mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của sự kiện sửa đổi đơn mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh đề nghị sửa đổi đơn mua hàng của sự kiện sửa đổi đơn mua hàng.',
    name: 'po_amendment_request_id',
    type: 'uuid',
  })
  poAmendmentRequestId!: string;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: PoAmendmentEventType;

  @Column({
    comment:
      'Định danh người dùng thực hiện sự kiện của sự kiện sửa đổi đơn mua hàng.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Ghi chú bổ sung cho sự kiện sửa đổi đơn mua hàng.',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  note!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sự kiện sửa đổi đơn mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
