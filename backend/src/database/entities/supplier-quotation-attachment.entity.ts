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
    comment: 'Định danh duy nhất của supplier quotation attachment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu supplier quotation attachment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh stored document liên quan.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment: 'Giá trị label của supplier quotation attachment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation attachment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
