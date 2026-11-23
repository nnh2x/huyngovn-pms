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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của supplier quotation version.',
  })
  id!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Giá trị version number của supplier quotation version.',
    name: 'version_number',
    type: 'int',
  })
  versionNumber!: number;

  @Column({
    comment: 'Giá trị currency của supplier quotation version.',
    type: 'varchar',
    length: 3,
  })
  currency!: string;

  @Column({
    comment: 'Giá trị validity date của supplier quotation version.',
    name: 'validity_date',
    type: 'date',
  })
  validityDate!: string;

  @Column({
    comment: 'Giá trị lead time days của supplier quotation version.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment: 'Giá trị total amount của supplier quotation version.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({
    comment:
      'Thời điểm diễn ra thao tác submitted trên supplier quotation version.',
    name: 'submitted_at',
    type: timestampColumnType,
  })
  submittedAt!: Date;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác submitted trên supplier quotation version.',
    name: 'submitted_by_user_id',
    type: 'uuid',
  })
  submittedByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation version.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
