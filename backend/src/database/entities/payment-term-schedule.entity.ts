import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { PaymentTerm } from './payment-term.entity';

export type PaymentTrigger =
  | 'po_issued'
  | 'po_confirmed'
  | 'contract_signed'
  | 'goods_shipped'
  | 'goods_received'
  | 'invoice_received'
  | 'invoice_approved'
  | 'acceptance_completed'
  | 'warranty_completed'
  | 'custom';

@Entity({ name: 'payment_term_schedules' })
@Index(['paymentTermId', 'sequence'], { unique: true })
export class PaymentTermSchedule {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của đợt thanh toán.',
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
    comment: 'Định danh điều kiện thanh toán chứa đợt này.',
    name: 'payment_term_id',
    type: 'uuid',
  })
  paymentTermId!: string;

  @ManyToOne(() => PaymentTerm, (term) => term.schedules, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'payment_term_id' })
  paymentTerm!: PaymentTerm;

  @Column({
    comment: 'Thứ tự của đợt thanh toán trong lịch thanh toán.',
    type: 'int',
  })
  sequence!: number;

  @Column({
    comment: 'Tên đợt thanh toán (ví dụ: Đặt cọc, Nghiệm thu, Bảo hành).',
    name: 'milestone_name',
    type: 'varchar',
    length: 255,
  })
  milestoneName!: string;

  @Column({
    comment:
      'Tỷ lệ thanh toán của đợt này (%); tổng các đợt phải bằng 100%.',
    name: 'payment_percentage',
    type: 'decimal',
    precision: 8,
    scale: 2,
  })
  paymentPercentage!: string;

  @Column({
    comment: 'Sự kiện kích hoạt thanh toán của đợt này.',
    name: 'payment_trigger',
    type: 'varchar',
    length: 32,
  })
  paymentTrigger!: PaymentTrigger;

  @Column({
    comment:
      'Mô tả sự kiện kích hoạt khi payment_trigger = custom (bắt buộc nhập trong trường hợp đó).',
    name: 'custom_trigger_description',
    type: 'text',
    nullable: true,
  })
  customTriggerDescription!: string | null;

  @Column({
    comment: 'Số ngày đến hạn sau sự kiện kích hoạt (không âm).',
    name: 'due_days',
    type: 'int',
    default: 0,
  })
  dueDays!: number;

  @Column({
    comment: 'Ghi chú của đợt thanh toán.',
    type: 'text',
    nullable: true,
  })
  remark!: string | null;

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
