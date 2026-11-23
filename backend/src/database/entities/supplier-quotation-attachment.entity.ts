import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_quotation_attachments' })
@Index(['supplierQuotationId', 'storedDocumentId'], { unique: true })
export class SupplierQuotationAttachment {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierQuotationAttachment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SupplierQuotationAttachment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường storedDocumentId.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment:
      'Giá trị của trường label trong bản ghi SupplierQuotationAttachment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotationAttachment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
