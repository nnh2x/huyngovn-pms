import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type DeliveryTermStatus = 'active' | 'inactive';
export type LeadTimeUnit = 'day' | 'week' | 'month';
export type LeadTimeBasis = 'calendar_days' | 'working_days';
export type LeadTimeTrigger =
  | 'po_issued'
  | 'po_confirmed'
  | 'contract_signed'
  | 'advance_payment_received'
  | 'specification_approved'
  | 'custom';

@Entity({ name: 'delivery_terms' })
@Index(['tenantId', 'code'], { unique: true })
export class DeliveryTerm {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của điều kiện giao hàng.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của bản ghi.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã điều kiện giao hàng, duy nhất trong tenant (ví dụ STD15).',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Tên điều kiện giao hàng.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Mô tả điều kiện giao hàng.',
    type: 'text',
    nullable: true,
  })
  description!: string | null;

  @Column({
    comment:
      'Thời gian cung ứng; để trống khi giao theo lịch thỏa thuận.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment: 'Đơn vị thời gian cung ứng: day, week hoặc month.',
    name: 'lead_time_unit',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  leadTimeUnit!: LeadTimeUnit | null;

  @Column({
    comment:
      'Cơ sở tính thời gian cung ứng: calendar_days (ngày lịch) hoặc working_days (ngày làm việc).',
    name: 'lead_time_basis',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  leadTimeBasis!: LeadTimeBasis | null;

  @Column({
    comment: 'Mốc bắt đầu tính thời gian cung ứng.',
    name: 'lead_time_trigger',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  leadTimeTrigger!: LeadTimeTrigger | null;

  @Column({
    comment:
      'Điều kiện mặc định của tenant; mỗi tenant tối đa một bản ghi mặc định và phải ở trạng thái active.',
    name: 'is_default',
    type: 'boolean',
    default: false,
  })
  isDefault!: boolean;

  @Column({
    comment: 'Trạng thái sử dụng: active hoặc inactive.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: DeliveryTermStatus;

  @Column({
    comment: 'Người dùng tạo bản ghi.',
    name: 'created_by',
    type: 'uuid',
    nullable: true,
  })
  createdBy!: string | null;

  @Column({
    comment: 'Người dùng cập nhật bản ghi gần nhất.',
    name: 'updated_by',
    type: 'uuid',
    nullable: true,
  })
  updatedBy!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
