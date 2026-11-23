import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type GoodsReturnStatus = 'draft' | 'submitted' | 'cancelled';

export type GoodsReturnSupplierResponseStatus =
  'pending' | 'accepted' | 'rejected';

@Entity({ name: 'goods_returns' })
@Index(['tenantId', 'documentNumber'], { unique: true })
@Index(['tenantId', 'createIdempotencyKey'], { unique: true })
@Index(['tenantId', 'submitIdempotencyKey'], { unique: true })
export class GoodsReturn {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiếu trả hàng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của phiếu trả hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh đơn mua hàng của phiếu trả hàng.',
    name: 'purchase_order_id',
    type: 'uuid',
  })
  purchaseOrderId!: string;

  @Column({
    comment: 'Định danh phiếu nhập hàng của phiếu trả hàng.',
    name: 'goods_receipt_id',
    type: 'uuid',
  })
  goodsReceiptId!: string;

  @Column({
    comment: 'Số chứng từ nghiệp vụ dùng để tra cứu và đối chiếu.',
    name: 'document_number',
    type: 'varchar',
    length: 32,
  })
  documentNumber!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của phiếu trả hàng.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: GoodsReturnStatus;

  @Column({
    comment: 'Trạng thái phản hồi của nhà cung cấp đối với yêu cầu trả hàng.',
    name: 'supplier_response_status',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  supplierResponseStatus!: GoodsReturnSupplierResponseStatus;

  @Column({
    comment: 'Lý do người dùng thực hiện nghiệp vụ này.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  reason!: string | null;

  @Column({
    comment: 'Số tham chiếu chứng từ giảm trừ do nhà cung cấp phát hành.',
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    comment: 'Số tham chiếu lô hàng thay thế cho hàng bị trả.',
    name: 'replacement_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  replacementReference!: string | null;

  @Column({
    comment: 'Khóa chống thực hiện trùng thao tác tạo mới trên phiếu trả hàng.',
    name: 'create_idempotency_key',
    type: 'varchar',
    length: 128,
  })
  createIdempotencyKey!: string;

  @Column({
    comment:
      'Khóa chống thực hiện trùng thao tác gửi xử lý trên phiếu trả hàng.',
    name: 'submit_idempotency_key',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  submitIdempotencyKey!: string | null;

  @Column({
    comment: 'Thời điểm hoàn tất thao tác gửi xử lý đối với phiếu trả hàng.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @Column({
    comment: 'Người dùng thực hiện thao tác tạo mới trên phiếu trả hàng.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiếu trả hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phiếu trả hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
