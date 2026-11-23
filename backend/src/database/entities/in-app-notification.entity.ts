import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'in_app_notifications' })
export class InAppNotification {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của thông báo trong ứng dụng.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của thông báo trong ứng dụng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh người nhận thông báo của thông báo trong ứng dụng.',
    name: 'recipient_user_id',
    type: 'uuid',
    nullable: true,
  })
  recipientUserId!: string | null;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 64,
  })
  eventType!: string;

  @Column({
    comment: 'Tiêu đề ngắn mô tả nội dung bản ghi.',
    type: 'varchar',
    length: 255,
  })
  title!: string;

  @Column({
    comment: 'Nội dung chi tiết hiển thị trong thông báo.',
    type: 'text',
  })
  body!: string;

  @Column({
    comment: 'Dữ liệu có cấu trúc được gửi kèm thông báo hoặc sự kiện.',
    type: 'simple-json',
    nullable: true,
  })
  payload!: Record<string, unknown> | null;

  @Column({
    comment:
      'Định danh thông điệp nguồn trong outbox của thông báo trong ứng dụng.',
    name: 'source_outbox_id',
    type: 'uuid',
    nullable: true,
  })
  sourceOutboxId!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác đọc đối với thông báo trong ứng dụng.',
    name: 'read_at',
    type: timestampColumnType,
    nullable: true,
  })
  readAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo thông báo trong ứng dụng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật thông báo trong ứng dụng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
