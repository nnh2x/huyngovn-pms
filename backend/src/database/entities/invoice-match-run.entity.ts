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
    comment: 'Định danh duy nhất của lần chạy đối soát hóa đơn.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của lần chạy đối soát hóa đơn.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh hóa đơn nhà cung cấp của lần chạy đối soát hóa đơn.',
    name: 'supplier_invoice_id',
    type: 'uuid',
  })
  supplierInvoiceId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của lần chạy đối soát hóa đơn.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của lần chạy đối soát hóa đơn.',
    type: 'varchar',
    length: 16,
  })
  status!: InvoiceMatchRunStatus;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment:
      'Người dùng thực hiện thao tác chạy xử lý trên lần chạy đối soát hóa đơn.',
    name: 'run_by_user_id',
    type: 'uuid',
  })
  runByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo lần chạy đối soát hóa đơn.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
