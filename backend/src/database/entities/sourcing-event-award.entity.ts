import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingEventAwardStatus = 'draft' | 'approved' | 'cancelled';

@Entity({ name: 'sourcing_event_awards' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['sourcingEventId'], { unique: true })
export class SourcingEventAward {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của quyết định trao thầu.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của quyết định trao thầu.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh sự kiện tìm nguồn cung của quyết định trao thầu.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của quyết định trao thầu.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: SourcingEventAwardStatus;

  @Column({
    comment: 'Tổng giá trị của tất cả các dòng được trao thầu.',
    name: 'total_awarded_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  totalAwardedAmount!: string;

  @Column({
    comment:
      'Chiến lược award: single_supplier (một NCC thắng toàn bộ) hoặc item_level (chọn NCC theo từng item).',
    name: 'strategy',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  strategy!: string | null;

  @Column({
    comment:
      'Phương pháp khuyến nghị tạo nên allocation: lowest_evaluated_cost, weighted_score, price_fallback hoặc manual.',
    name: 'recommendation_method',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  recommendationMethod!: string | null;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác approve trên quyết định trao thầu.',
    name: 'approve_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  approveIdempotencyKey!: string | null;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác phê duyệt đối với quyết định trao thầu.',
    name: 'approved_at',
    type: timestampColumnType,
    nullable: true,
  })
  approvedAt!: Date | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác phê duyệt trên quyết định trao thầu.',
    name: 'approved_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  approvedByUserId!: string | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên quyết định trao thầu.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo quyết định trao thầu.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật quyết định trao thầu gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
