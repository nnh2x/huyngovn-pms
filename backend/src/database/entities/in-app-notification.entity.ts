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
    comment: 'Định danh duy nhất của in app notification.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu in app notification.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh recipient user liên quan.',
    name: 'recipient_user_id',
    type: 'uuid',
    nullable: true,
  })
  recipientUserId!: string | null;

  @Column({
    comment: 'Giá trị event type của in app notification.',
    name: 'event_type',
    type: 'varchar',
    length: 64,
  })
  eventType!: string;

  @Column({
    comment: 'Giá trị title của in app notification.',
    type: 'varchar',
    length: 255,
  })
  title!: string;

  @Column({ comment: 'Giá trị body của in app notification.', type: 'text' })
  body!: string;

  @Column({
    comment: 'Giá trị payload của in app notification.',
    type: 'simple-json',
    nullable: true,
  })
  payload!: Record<string, unknown> | null;

  @Column({
    comment: 'Định danh source outbox liên quan.',
    name: 'source_outbox_id',
    type: 'uuid',
    nullable: true,
  })
  sourceOutboxId!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác read trên in app notification.',
    name: 'read_at',
    type: timestampColumnType,
    nullable: true,
  })
  readAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo in app notification.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật in app notification gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
