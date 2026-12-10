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
 * Tenant-scoped currency directory. Only `active` currencies can be
 * selected on procurement documents; exchange rates between two
 * currencies of the same tenant live in CurrencyExchangeRate.
 */
@Entity({ name: 'currencies' })
@Index(['tenantId', 'code'], { unique: true })
export class Currency {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tiền tệ trong danh mục.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu danh mục tiền tệ này.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 gồm 3 ký tự (ví dụ VND, USD, EUR).',
    type: 'varchar',
    length: 3,
  })
  code!: string;

  @Column({
    comment: 'Tên tiền tệ dùng để hiển thị (ví dụ Việt Nam đồng).',
    type: 'varchar',
    length: 100,
  })
  name!: string;

  @Column({
    comment: 'Ký hiệu tiền tệ ngắn dùng khi hiển thị số tiền (ví dụ ₫, $).',
    type: 'varchar',
    length: 8,
    nullable: true,
  })
  symbol!: string | null;

  @Column({
    comment:
      'Số chữ số thập phân của phần lẻ tiền tệ (VND: 0, USD/EUR: 2) để định dạng và làm tròn số tiền.',
    name: 'decimal_places',
    type: 'smallint',
    default: 2,
  })
  decimalPlaces!: number;

  @Column({
    comment:
      'Trạng thái sử dụng: chỉ tiền tệ active mới được chọn trên chứng từ mua hàng.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: 'active' | 'inactive';

  @CreateDateColumn({
    comment: 'Thời điểm tạo tiền tệ trong danh mục.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật tiền tệ gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
