import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_quotation_evaluation_scores' })
@Index(['supplierQuotationId', 'criterionId'], { unique: true })
export class SupplierQuotationEvaluationScore {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'supplier_quotation_id', type: 'uuid' })
  supplierQuotationId!: string;

  @Column({ name: 'criterion_id', type: 'uuid' })
  criterionId!: string;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  score!: string;

  @Column({ name: 'is_compliant', type: 'boolean', nullable: true })
  isCompliant!: boolean | null;

  @Column({ name: 'evaluated_by_user_id', type: 'uuid' })
  evaluatedByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
