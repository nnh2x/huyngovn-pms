import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InvoiceMatchRunStatus = 'matched' | 'exception';

@Entity({ name: 'invoice_match_runs' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class InvoiceMatchRun {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi InvoiceMatchRun.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi InvoiceMatchRun.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierInvoiceId.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseOrderId.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi InvoiceMatchRun.',
    type: 'varchar',
    length: 16,
  })
  status!: InvoiceMatchRunStatus;

  @Column({
    comment: 'Giá trị của trường idempotencyKey trong bản ghi InvoiceMatchRun.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường runByUserId.',
    name: 'run_by_user_id',
    type: 'uuid',
  })
  runByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi InvoiceMatchRun.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
