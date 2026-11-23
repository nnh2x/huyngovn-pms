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
    comment: 'Định danh duy nhất của outbox message.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Giá trị idempotency key của outbox message.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Giá trị event type của outbox message.',
    name: 'event_type',
    type: 'varchar',
    length: 64,
  })
  eventType!: string;

  @Column({
    comment: 'Giá trị payload của outbox message.',
    type: 'simple-json',
  })
  payload!: Record<string, unknown>;

  @Column({
    comment: 'Trạng thái hiện tại của outbox message.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: OutboxStatus;

  @Column({
    comment: 'Giá trị attempts của outbox message.',
    type: 'integer',
    default: 0,
  })
  attempts!: number;

  @Column({
    comment: 'Giá trị last error của outbox message.',
    name: 'last_error',
    type: 'text',
    nullable: true,
  })
  lastError!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo outbox message.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật outbox message gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
