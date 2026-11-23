import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type QuotationClarificationAuthorRole = 'buyer' | 'supplier';

@Entity({ name: 'supplier_quotation_clarifications' })
@Index(['supplierQuotationId', 'createdAt'])
export class SupplierQuotationClarification {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierQuotationClarification.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường buyerTenantId.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Giá trị của trường authorRole trong bản ghi SupplierQuotationClarification.',
    name: 'author_role',
    type: 'varchar',
    length: 16,
  })
  authorRole!: QuotationClarificationAuthorRole;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường authorUserId.',
    name: 'author_user_id',
    type: 'uuid',
  })
  authorUserId!: string;

  @Column({
    comment:
      'Giá trị của trường message trong bản ghi SupplierQuotationClarification.',
    type: 'text',
  })
  message!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotationClarification.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
