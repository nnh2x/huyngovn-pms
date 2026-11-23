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
    comment: 'Định danh duy nhất của bản ghi OutboxMessage.',
  })
  id!: string;

  @Index({ unique: true })
  @Column({
    comment: 'Giá trị của trường idempotencyKey trong bản ghi OutboxMessage.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Giá trị của trường eventType trong bản ghi OutboxMessage.',
    name: 'event_type',
    type: 'varchar',
    length: 64,
  })
  eventType!: string;

  @Column({
    comment: 'Giá trị của trường payload trong bản ghi OutboxMessage.',
    type: 'simple-json',
  })
  payload!: Record<string, unknown>;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi OutboxMessage.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: OutboxStatus;

  @Column({
    comment: 'Giá trị của trường attempts trong bản ghi OutboxMessage.',
    type: 'integer',
    default: 0,
  })
  attempts!: number;

  @Column({
    comment: 'Giá trị của trường lastError trong bản ghi OutboxMessage.',
    name: 'last_error',
    type: 'text',
    nullable: true,
  })
  lastError!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi OutboxMessage.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi OutboxMessage gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
