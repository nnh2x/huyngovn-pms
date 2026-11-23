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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của purchase requisition line.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu purchase requisition line.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh purchase requisition liên quan.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment: 'Giá trị line number của purchase requisition line.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment: 'Định danh budget account liên quan.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment: 'Định danh item master liên quan.',
    name: 'item_master_id',
    type: 'uuid',
    nullable: true,
  })
  itemMasterId!: string | null;

  @Column({
    comment: 'Giá trị quantity của purchase requisition line.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment: 'Giá trị unit price của purchase requisition line.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  unitPrice!: string | null;

  @Column({
    comment: 'Giá trị needed by date của purchase requisition line.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment: 'Giá trị amount của purchase requisition line.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Giá trị ordered amount của purchase requisition line.',
    name: 'ordered_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  orderedAmount!: string;

  @Column({
    comment: 'Giá trị committed amount của purchase requisition line.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  committedAmount!: string;

  @Column({
    comment: 'Giá trị description của purchase requisition line.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  description!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase requisition line.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật purchase requisition line gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
