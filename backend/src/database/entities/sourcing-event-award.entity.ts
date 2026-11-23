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
    comment: 'Định danh duy nhất của bản ghi SourcingEventAward.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SourcingEventAward.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventId.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Giá trị của trường documentNumber trong bản ghi SourcingEventAward.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi SourcingEventAward.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SourcingEventAwardStatus;

  @Column({
    comment:
      'Giá trị của trường totalAwardedAmount trong bản ghi SourcingEventAward.',
    name: 'total_awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAwardedAmount!: string;

  @Column({
    comment:
      'Giá trị của trường approveIdempotencyKey trong bản ghi SourcingEventAward.',
    name: 'approve_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  approveIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường approvedAt.',
    name: 'approved_at',
    type: timestampColumnType,
    nullable: true,
  })
  approvedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường approvedByUserId.',
    name: 'approved_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  approvedByUserId!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SourcingEventAward.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi SourcingEventAward gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
