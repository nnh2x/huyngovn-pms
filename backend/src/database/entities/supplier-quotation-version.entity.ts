import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_quotation_versions' })
@Index(['supplierQuotationId', 'versionNumber'], { unique: true })
export class SupplierQuotationVersion {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiên bản báo giá nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh báo giá nhà cung cấp của phiên bản báo giá nhà cung cấp.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Số thứ tự phiên bản được phát hành hoặc gửi lại.',
    name: 'version_number',
    type: 'int',
  })
  versionNumber!: number;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
  })
  currency!: string;

  @Column({
    comment: 'Ngày cuối cùng báo giá còn hiệu lực.',
    name: 'validity_date',
    type: 'date',
  })
  validityDate!: string;

  @Column({
    comment: 'Số ngày nhà cung cấp cần để giao hàng kể từ khi nhận đơn.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment: 'Tổng giá trị tiền của phiên bản báo giá nhà cung cấp.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác gửi xử lý đối với phiên bản báo giá nhà cung cấp.',
    name: 'submitted_at',
    type: timestampColumnType,
  })
  submittedAt!: Date;

  @Column({
    comment:
      'Người dùng thực hiện thao tác gửi xử lý trên phiên bản báo giá nhà cung cấp.',
    name: 'submitted_by_user_id',
    type: 'uuid',
  })
  submittedByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiên bản báo giá nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
