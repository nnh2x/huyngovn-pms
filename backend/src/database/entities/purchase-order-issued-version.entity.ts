import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_issued_versions' })
@Index(['purchaseOrderId', 'versionNumber'], { unique: true })
@Index(['tenantId', 'issueIdempotencyKey'], { unique: true })
export class PurchaseOrderIssuedVersion {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiên bản đơn mua hàng đã phát hành.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của phiên bản đơn mua hàng đã phát hành.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của phiên bản đơn mua hàng đã phát hành.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Số thứ tự phiên bản được phát hành hoặc gửi lại.',
    name: 'version_number',
    type: 'int',
  })
  versionNumber!: number;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Mã tiền tệ ISO 4217 áp dụng cho các giá trị tiền.',
    type: 'varchar',
    length: 3,
  })
  currency!: string;

  @Column({
    comment: 'Tổng giá trị tiền của phiên bản đơn mua hàng đã phát hành.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({
    comment: 'Điều khoản và thời hạn thanh toán đã thỏa thuận.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác phát hành trên phiên bản đơn mua hàng đã phát hành.',
    name: 'issued_by_user_id',
    type: 'uuid',
  })
  issuedByUserId!: string;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác phát hành đối với phiên bản đơn mua hàng đã phát hành.',
    name: 'issued_at',
    type: timestampColumnType,
  })
  issuedAt!: Date;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác issue trên phiên bản đơn mua hàng đã phát hành.',
    name: 'issue_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  issueIdempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiên bản đơn mua hàng đã phát hành.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
