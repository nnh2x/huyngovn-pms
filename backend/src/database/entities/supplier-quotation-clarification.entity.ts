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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'buyer_tenant_id', type: 'uuid' })
  buyerTenantId!: string;

  @Column({ name: 'supplier_quotation_id', type: 'uuid' })
  supplierQuotationId!: string;

  @Column({ name: 'author_role', type: 'varchar', length: 16 })
  authorRole!: QuotationClarificationAuthorRole;

  @Column({ name: 'author_user_id', type: 'uuid' })
  authorUserId!: string;

  @Column({ type: 'text' })
  message!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
