import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

/**
 * Tenant-scoped exchange rate between two currencies of its directory.
 * Semantics: 1 unit of `fromCurrency` = `rate` units of `toCurrency`;
 * document totals are converted by multiplying by this rate (or its
 * inverse when only the reverse pair is maintained).
 */
@Entity({ name: 'currency_exchange_rates' })
@Index(['tenantId', 'fromCurrencyId', 'toCurrencyId'], { unique: true })
export class CurrencyExchangeRate {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của một tỷ giá hối đoái.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu tỷ giá này.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Tiền tệ gốc của cặp tỷ giá (số tiền trên chứng từ theo tiền tệ này).',
    name: 'from_currency_id',
    type: 'uuid',
  })
  fromCurrencyId!: string;

  @Column({
    comment:
      'Tiền tệ quy đổi đích của cặp tỷ giá (thường là tiền tệ cơ sở dùng để báo cáo).',
    name: 'to_currency_id',
    type: 'uuid',
  })
  toCurrencyId!: string;

  @Column({
    comment:
      'Tỷ giá quy đổi: 1 đơn vị tiền tệ gốc bằng bấy nhiêu đơn vị tiền tệ đích.',
    type: 'decimal',
    precision: 20,
    scale: 10,
  })
  rate!: string;

  @Column({
    comment: 'Ngày hiệu lực của tỷ giá này.',
    name: 'rate_date',
    type: 'date',
  })
  rateDate!: string;

  @Column({
    comment:
      'Nguồn cung cấp tỷ giá (ví dụ nhập tay "manual" hoặc tên hệ thống bên thứ ba).',
    type: 'varchar',
    length: 32,
    default: 'manual',
  })
  source!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tỷ giá.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật tỷ giá gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
