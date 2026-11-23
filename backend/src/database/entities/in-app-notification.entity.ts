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
    comment: 'Định danh duy nhất của bản ghi InAppNotification.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi InAppNotification.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường recipientUserId.',
    name: 'recipient_user_id',
    type: 'uuid',
    nullable: true,
  })
  recipientUserId!: string | null;

  @Column({
    comment: 'Giá trị của trường eventType trong bản ghi InAppNotification.',
    name: 'event_type',
    type: 'varchar',
    length: 64,
  })
  eventType!: string;

  @Column({
    comment: 'Giá trị của trường title trong bản ghi InAppNotification.',
    type: 'varchar',
    length: 255,
  })
  title!: string;

  @Column({
    comment: 'Giá trị của trường body trong bản ghi InAppNotification.',
    type: 'text',
  })
  body!: string;

  @Column({
    comment: 'Giá trị của trường payload trong bản ghi InAppNotification.',
    type: 'simple-json',
    nullable: true,
  })
  payload!: Record<string, unknown> | null;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourceOutboxId.',
    name: 'source_outbox_id',
    type: 'uuid',
    nullable: true,
  })
  sourceOutboxId!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường readAt.',
    name: 'read_at',
    type: timestampColumnType,
    nullable: true,
  })
  readAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi InAppNotification.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi InAppNotification gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
