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
    comment: 'Định danh duy nhất của bản ghi PurchaseRequisitionAttachment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseRequisitionAttachment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseRequisitionId.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường storedDocumentId.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment:
      'Giá trị của trường label trong bản ghi PurchaseRequisitionAttachment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseRequisitionAttachment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
