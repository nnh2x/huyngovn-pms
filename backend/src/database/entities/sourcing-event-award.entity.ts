import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventAwardStatus = 'draft' | 'approved';

@Entity({ name: 'sourcing_event_awards' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventId'], { unique: true })
export class SourcingEventAward {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sourcing event award.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu sourcing event award.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh sourcing event liên quan.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Giá trị document number của sourcing event award.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của sourcing event award.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SourcingEventAwardStatus;

  @Column({
    comment: 'Giá trị total awarded amount của sourcing event award.',
    name: 'total_awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAwardedAmount!: string;

  @Column({
    comment: 'Giá trị approve idempotency key của sourcing event award.',
    name: 'approve_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  approveIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm diễn ra thao tác approved trên sourcing event award.',
    name: 'approved_at',
    type: timestampColumnType,
    nullable: true,
  })
  approvedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác approved trên sourcing event award.',
    name: 'approved_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  approvedByUserId!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên sourcing event award.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sourcing event award.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật sourcing event award gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
