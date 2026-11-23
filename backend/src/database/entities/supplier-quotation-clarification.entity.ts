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
    comment: 'Định danh duy nhất của supplier quotation clarification.',
  })
  id!: string;

  @Column({
    comment: 'Định danh buyer tenant liên quan.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Giá trị author role của supplier quotation clarification.',
    name: 'author_role',
    type: 'varchar',
    length: 16,
  })
  authorRole!: QuotationClarificationAuthorRole;

  @Column({
    comment: 'Định danh author user liên quan.',
    name: 'author_user_id',
    type: 'uuid',
  })
  authorUserId!: string;

  @Column({
    comment: 'Giá trị message của supplier quotation clarification.',
    type: 'text',
  })
  message!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation clarification.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
