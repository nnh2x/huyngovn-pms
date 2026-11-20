import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_issued_version_lines' })
@Index(['issuedVersionId', 'lineNumber'], { unique: true })
export class PurchaseOrderIssuedVersionLine {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'issued_version_id', type: 'uuid' })
  issuedVersionId!: string;

  @Column({ name: 'line_number', type: 'int' })
  lineNumber!: number;

  @Column({ name: 'purchase_requisition_line_id', type: 'uuid' })
  purchaseRequisitionLineId!: string;

  @Column({ name: 'unit_price', type: 'decimal', precision: 18, scale: 2 })
  unitPrice!: string;

  @Column({
    name: 'tax_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  taxAmount!: string;

  @Column({ name: 'line_total', type: 'decimal', precision: 18, scale: 2 })
  lineTotal!: string;

  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true })
  quantity!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
