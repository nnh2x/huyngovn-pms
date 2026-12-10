import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { SupplierQuotation } from './supplier-quotation.entity';

/**
 * One buyer negotiation round on a submitted supplier quotation:
 * the buyer proposes a target unit price for one quoted line and/or
 * target delivery fees per delivery point. The supplier is notified
 * and can revise the quotation (new prices clear the buyer decision
 * on resubmit). Full round history is kept per quotation.
 */
@Entity({ name: 'supplier_quotation_negotiations' })
@Index(['supplierQuotationId', 'createdAt'])
export class SupplierQuotationNegotiation {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của một vòng đàm phán giá trên báo giá nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu (bên mua) của vòng đàm phán giá.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh báo giá được đàm phán.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @ManyToOne(() => SupplierQuotation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplier_quotation_id' })
  quotation!: SupplierQuotation;

  @Column({
    comment:
      'Định danh dòng sự kiện tìm nguồn được đàm phán (đơn giá/điểm giao).',
    name: 'sourcing_event_line_id',
    type: 'uuid',
  })
  sourcingEventLineId!: string;

  @Column({
    comment:
      'Đơn giá mục tiêu bên mua đề xuất cho dòng hàng; để trống khi chỉ đàm phán phí vận chuyển.',
    name: 'target_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  targetUnitPrice!: string | null;

  @Column({
    comment:
      'Đơn giá nhà cung cấp đang báo tại thời điểm bên mua đàm phán (snapshot để so sánh tăng/giảm với giá mục tiêu).',
    name: 'current_unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  currentUnitPrice!: string | null;

  @Column({
    comment: 'Ghi chú đàm phán của bên mua gửi kèm đề xuất giá.',
    name: 'note',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  note!: string | null;

  @Column({
    comment: 'Định danh người dùng bên mua tạo đề xuất đàm phán.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm bên mua gửi đề xuất đàm phán.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật đề xuất đàm phán gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
