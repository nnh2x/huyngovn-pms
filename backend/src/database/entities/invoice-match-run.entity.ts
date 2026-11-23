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
    comment: 'Định danh duy nhất của invoice match run.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu invoice match run.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier invoice liên quan.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment: 'Định danh purchase order liên quan.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Trạng thái hiện tại của invoice match run.',
    type: 'varchar',
    length: 16,
  })
  status!: InvoiceMatchRunStatus;

  @Column({
    comment: 'Giá trị idempotency key của invoice match run.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác run trên invoice match run.',
    name: 'run_by_user_id',
    type: 'uuid',
  })
  runByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo invoice match run.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
