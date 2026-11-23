import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type OutboxStatus = 'pending' | 'sent' | 'failed';

@Entity({ name: 'outbox_messages' })
export class OutboxMessage {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của thông điệp chờ phát hành.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 64,
  })
  eventType!: string;

  @Column({
    comment: 'Dữ liệu có cấu trúc được gửi kèm thông báo hoặc sự kiện.',
    type: 'simple-json',
  })
  payload!: Record<string, unknown>;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của thông điệp chờ phát hành.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: OutboxStatus;

  @Column({
    comment: 'Số lần hệ thống đã thử phát hành thông điệp.',
    type: 'integer',
    default: 0,
  })
  attempts!: number;

  @Column({
    comment: 'Thông báo lỗi gần nhất khi phát hành thông điệp thất bại.',
    name: 'last_error',
    type: 'text',
    nullable: true,
  })
  lastError!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo thông điệp chờ phát hành.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật thông điệp chờ phát hành gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
