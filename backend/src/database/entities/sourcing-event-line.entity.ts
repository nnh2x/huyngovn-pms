import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'sourcing_event_lines' })
@Index(['sourcingEventId', 'purchaseRequisitionLineId'], { unique: true })
export class SourcingEventLine {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dòng hàng trong sự kiện tìm nguồn cung.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của dòng hàng trong sự kiện tìm nguồn cung.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh sự kiện tìm nguồn cung của dòng hàng trong sự kiện tìm nguồn cung.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Định danh yêu cầu mua hàng của dòng hàng trong sự kiện tìm nguồn cung.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment:
      'Định danh dòng yêu cầu mua hàng của dòng hàng trong sự kiện tìm nguồn cung.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment:
      'Ảnh chụp điều kiện giao hàng áp dụng cho dòng RFQ (override theo Item hoặc kế thừa từ header RFQ).',
    name: 'delivery_terms_snapshot',
    type: 'simple-json',
    nullable: true,
  })
  deliveryTermsSnapshot!: Record<string, unknown> | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo dòng hàng trong sự kiện tìm nguồn cung.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
