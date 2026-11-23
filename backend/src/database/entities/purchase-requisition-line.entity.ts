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
    comment: 'Định danh duy nhất của bản ghi PurchaseRequisitionLine.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseRequisitionLine.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường purchaseRequisitionId.',
    name: 'purchase_requisition_id',
    type: 'uuid',
  })
  purchaseRequisitionId!: string;

  @Column({
    comment:
      'Giá trị của trường lineNumber trong bản ghi PurchaseRequisitionLine.',
    name: 'line_number',
    type: 'int',
  })
  lineNumber!: number;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường budgetAccountId.',
    name: 'budget_account_id',
    type: 'uuid',
  })
  budgetAccountId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường itemMasterId.',
    name: 'item_master_id',
    type: 'uuid',
    nullable: true,
  })
  itemMasterId!: string | null;

  @Column({
    comment:
      'Giá trị của trường quantity trong bản ghi PurchaseRequisitionLine.',
    type: 'decimal',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  quantity!: string | null;

  @Column({
    comment:
      'Giá trị của trường unitPrice trong bản ghi PurchaseRequisitionLine.',
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  unitPrice!: string | null;

  @Column({
    comment:
      'Giá trị của trường neededByDate trong bản ghi PurchaseRequisitionLine.',
    name: 'needed_by_date',
    type: 'date',
    nullable: true,
  })
  neededByDate!: string | null;

  @Column({
    comment: 'Giá trị của trường amount trong bản ghi PurchaseRequisitionLine.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment:
      'Giá trị của trường orderedAmount trong bản ghi PurchaseRequisitionLine.',
    name: 'ordered_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  orderedAmount!: string;

  @Column({
    comment:
      'Giá trị của trường committedAmount trong bản ghi PurchaseRequisitionLine.',
    name: 'committed_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: '0',
  })
  committedAmount!: string;

  @Column({
    comment:
      'Giá trị của trường description trong bản ghi PurchaseRequisitionLine.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  description!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseRequisitionLine.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi PurchaseRequisitionLine gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
