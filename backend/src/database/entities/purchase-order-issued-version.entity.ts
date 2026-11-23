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
    comment: 'Định danh duy nhất của purchase order issued version.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu purchase order issued version.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Giá trị version number của purchase order issued version.',
    name: 'version_number',
    type: 'int',
  })
  versionNumber!: number;

  @Column({
    comment: 'Giá trị document number của purchase order issued version.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Giá trị currency của purchase order issued version.',
    type: 'varchar',
    length: 3,
  })
  currency!: string;

  @Column({
    comment: 'Giá trị total amount của purchase order issued version.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({
    comment: 'Giá trị payment terms của purchase order issued version.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác issued trên purchase order issued version.',
    name: 'issued_by_user_id',
    type: 'uuid',
  })
  issuedByUserId!: string;

  @Column({
    comment:
      'Thời điểm diễn ra thao tác issued trên purchase order issued version.',
    name: 'issued_at',
    type: timestampColumnType,
  })
  issuedAt!: Date;

  @Column({
    comment:
      'Cho biết purchase order issued version có ở trạng thái sue idempotency key hay không.',
    name: 'issue_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  issueIdempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase order issued version.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
