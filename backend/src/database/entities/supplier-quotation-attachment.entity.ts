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
    comment: 'Định danh duy nhất của tệp đính kèm báo giá nhà cung cấp.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của tệp đính kèm báo giá nhà cung cấp.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh báo giá nhà cung cấp của tệp đính kèm báo giá nhà cung cấp.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Định danh tệp được lưu trữ của tệp đính kèm báo giá nhà cung cấp.',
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
    comment: 'Thời điểm tạo tệp đính kèm báo giá nhà cung cấp.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
