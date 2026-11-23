import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventType = 'rfq' | 'rfp';

export type SourcingEventStatus = 'draft' | 'cancelled';

@Entity({ name: 'sourcing_events' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class SourcingEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SourcingEvent.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SourcingEvent.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Giá trị của trường documentNumber trong bản ghi SourcingEvent.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Giá trị của trường eventType trong bản ghi SourcingEvent.',
    name: 'event_type',
    type: 'varchar',
    length: 8,
  })
  eventType!: SourcingEventType;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi SourcingEvent.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SourcingEventStatus;

  @Column({
    comment: 'Giá trị của trường title trong bản ghi SourcingEvent.',
    type: 'varchar',
    length: 255,
  })
  title!: string;

  @Column({
    comment: 'Giá trị của trường responseDeadline trong bản ghi SourcingEvent.',
    name: 'response_deadline',
    type: timestampColumnType,
  })
  responseDeadline!: Date;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường quotationsOpenedAt.',
    name: 'quotations_opened_at',
    type: timestampColumnType,
    nullable: true,
  })
  quotationsOpenedAt!: Date | null;

  @Column({
    comment: 'Giá trị của trường sourcingCriteria trong bản ghi SourcingEvent.',
    name: 'sourcing_criteria',
    type: 'text',
    nullable: true,
  })
  sourcingCriteria!: string | null;

  @Column({
    comment:
      'Giá trị của trường evaluationCriteria trong bản ghi SourcingEvent.',
    name: 'evaluation_criteria',
    type: 'text',
    nullable: true,
  })
  evaluationCriteria!: string | null;

  @Column({
    comment: 'Giá trị của trường idempotencyKey trong bản ghi SourcingEvent.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SourcingEvent.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi SourcingEvent gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
