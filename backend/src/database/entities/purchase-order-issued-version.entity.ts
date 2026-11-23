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
    comment: 'Định danh duy nhất của bản ghi PurchaseOrderIssuedVersion.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseOrderIssuedVersion.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment:
      'Giá trị của trường versionNumber trong bản ghi PurchaseOrderIssuedVersion.',
    name: 'version_number',
    type: 'int',
  })
  versionNumber!: number;

  @Column({
    comment:
      'Giá trị của trường documentNumber trong bản ghi PurchaseOrderIssuedVersion.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment:
      'Giá trị của trường currency trong bản ghi PurchaseOrderIssuedVersion.',
    type: 'varchar',
    length: 3,
  })
  currency!: string;

  @Column({
    comment:
      'Giá trị của trường totalAmount trong bản ghi PurchaseOrderIssuedVersion.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({
    comment:
      'Giá trị của trường paymentTerms trong bản ghi PurchaseOrderIssuedVersion.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường issuedByUserId.',
    name: 'issued_by_user_id',
    type: 'uuid',
  })
  issuedByUserId!: string;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường issuedAt.',
    name: 'issued_at',
    type: timestampColumnType,
  })
  issuedAt!: Date;

  @Column({
    comment: 'Cờ trạng thái được biểu diễn bởi trường issueIdempotencyKey.',
    name: 'issue_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  issueIdempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseOrderIssuedVersion.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
