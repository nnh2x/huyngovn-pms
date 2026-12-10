import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { PurchaseRequisitionLineDeliveryAllocation } from './purchase-requisition-line-delivery-allocation.entity';

@Entity({ name: 'purchase_requisition_lines' })
@Index(['purchaseRequisitionId', 'lineNumber'], { unique: true })
export class PurchaseRequisitionLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dòng yêu cầu mua hàng.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của dòng yêu cầu mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh yêu cầu mua hàng của dòng yêu cầu mua hàng.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment: 'Số thứ tự của dòng trong chứng từ.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment:
      'Loại dòng yêu cầu: hàng hóa (goods), dịch vụ (service) hoặc phí giao hàng (delivery) — dòng delivery tách bạch chi phí giao hàng khỏi chi phí hàng hóa/dịch vụ khi truy vết và không đưa vào chào giá.',
    name: 'line_type',
    type: 'varchar',
    length: 16,
    default: 'goods',
  })
  lineType!: 'goods' | 'service' | 'delivery';

  @OneToMany(
    () => PurchaseRequisitionLineDeliveryAllocation,
    (allocation) => allocation.line,
    { cascade: ['insert', 'remove'] },
  )
  deliveryAllocations!: PurchaseRequisitionLineDeliveryAllocation[];

  @Column({
    comment: 'Định danh tài khoản ngân sách của dòng yêu cầu mua hàng.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Định danh hàng hóa chuẩn của dòng yêu cầu mua hàng.',
    name: 'item_master_id',
    type: 'uuid',
    nullable: true,
  })
  itemMasterId!: string | null;

  @Column({
    comment: 'Số lượng hàng hóa hoặc dịch vụ của dòng chứng từ.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Đơn giá chưa thuế của một đơn vị hàng hóa hoặc dịch vụ.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  unitPrice!: string | null;

  @Column({
    comment: 'Ngày bên yêu cầu cần nhận hàng hoặc hoàn tất dịch vụ.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị đã đặt mua từ dòng yêu cầu.',
    name: 'ordered_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  orderedAmount!: string;

  @Column({
    comment: 'Số ngân sách đã cam kết cho giao dịch.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  committedAmount!: string;

  @Column({
    comment: 'Mô tả hàng hóa hoặc nhu cầu mua sắm của dòng yêu cầu.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  description!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng yêu cầu mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật dòng yêu cầu mua hàng gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
