import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'supplier_quotation_versions' })
@Index(['supplierQuotationId', 'versionNumber'], { unique: true })
export class SupplierQuotationVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'supplier_quotation_id', type: 'uuid' })
  supplierQuotationId!: string;

  @Column({ name: 'version_number', type: 'int' })
  versionNumber!: number;

  @Column({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ name: 'validity_date', type: 'date' })
  validityDate!: string;

  @Column({ name: 'lead_time_days', type: 'int', nullable: true })
  leadTimeDays!: number | null;

  @Column({
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({ name: 'submitted_at', type: timestampColumnType })
  submittedAt!: Date;

  @Column({ name: 'submitted_by_user_id', type: 'uuid' })
  submittedByUserId!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
