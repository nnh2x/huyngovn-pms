import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_requisition_lines' })
@Index(['purchaseRequisitionId', 'lineNumber'], { unique: true })
export class PurchaseRequisitionLine {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_requisition_id', type: 'uuid' })
  purchaseRequisitionId!: string;

  @Column({ name: 'line_number', type: 'int' })
  lineNumber!: number;

  @Column({ name: 'budget_account_id', type: 'uuid' })
  budgetAccountId!: string;

  @Column({ name: 'item_master_id', type: 'uuid', nullable: true })
  itemMasterId!: string | null;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  quantity!: string | null;

  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  unitPrice!: string | null;

  @Column({ name: 'needed_by_date', type: 'date', nullable: true })
  neededByDate!: string | null;

  @Column({ type: 'decimal', precision: 18, scale: 2 })
  amount!: string;

  @Column({
    name: 'ordered_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  orderedAmount!: string;

  @Column({
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  committedAmount!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
