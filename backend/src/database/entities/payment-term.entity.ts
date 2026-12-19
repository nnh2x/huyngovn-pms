import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { PaymentTermSchedule } from './payment-term-schedule.entity';

export type PaymentTermStatus = 'active' | 'inactive';
export type PaymentTermType = 'single' | 'installment';

@Entity({ name: 'payment_terms' })
@Index(['tenantId', 'code'], { unique: true })
export class PaymentTerm {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của điều kiện thanh toán.',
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
    comment: 'Mã điều kiện thanh toán, duy nhất trong tenant (ví dụ NET30).',
    type: 'varchar',
    length: 64,
  })
  code!: string;

  @Column({
    comment: 'Tên điều kiện thanh toán.',
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    comment: 'Mô tả điều kiện thanh toán.',
    type: 'text',
    nullable: true,
  })
  description!: string | null;

  @Column({
    comment: 'Loại thanh toán: single (một đợt) hoặc installment (nhiều đợt).',
    name: 'payment_type',
    type: 'varchar',
    length: 16,
    default: 'single',
  })
  paymentType!: PaymentTermType;

  @Column({
    comment: 'Định danh phương thức thanh toán áp dụng.',
    name: 'payment_method_id',
    type: 'uuid',
  })
  paymentMethodId!: string;

  @Column({
    comment:
      'Chiết khấu thanh toán sớm (%) trong khoảng 0-100, để trống nếu không áp dụng.',
    name: 'early_payment_discount',
    type: 'decimal',
    precision: 8,
    scale: 2,
    nullable: true,
  })
  earlyPaymentDiscount!: string | null;

  @Column({
    comment: 'Số ngày hưởng chiết khấu sớm; bắt buộc > 0 khi có chiết khấu.',
    name: 'early_payment_days',
    type: 'int',
    nullable: true,
  })
  earlyPaymentDays!: number | null;

  @Column({
    comment: 'Điều khoản thanh toán bổ sung.',
    name: 'additional_terms',
    type: 'text',
    nullable: true,
  })
  additionalTerms!: string | null;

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
  status!: PaymentTermStatus;

  @OneToMany(() => PaymentTermSchedule, (s) => s.paymentTerm, {
    cascade: ['insert', 'update', 'remove'],
  })
  schedules!: PaymentTermSchedule[];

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
