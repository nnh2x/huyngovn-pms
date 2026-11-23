import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_requisition_attachments' })
@Index(['purchaseRequisitionId', 'storedDocumentId'], { unique: true })
export class PurchaseRequisitionAttachment {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tệp đính kèm yêu cầu mua hàng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của tệp đính kèm yêu cầu mua hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh yêu cầu mua hàng của tệp đính kèm yêu cầu mua hàng.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment: 'Định danh tệp được lưu trữ của tệp đính kèm yêu cầu mua hàng.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment: 'Nhãn hiển thị giúp người dùng nhận biết nội dung.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tệp đính kèm yêu cầu mua hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
