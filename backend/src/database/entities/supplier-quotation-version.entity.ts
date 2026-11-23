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
    comment: 'Định danh duy nhất của bản ghi SupplierQuotationVersion.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Giá trị của trường versionNumber trong bản ghi SupplierQuotationVersion.',
    name: 'version_number',
    type: 'int',
  })
  versionNumber!: number;

  @Column({
    comment:
      'Giá trị của trường currency trong bản ghi SupplierQuotationVersion.',
    type: 'varchar',
    length: 3,
  })
  currency!: string;

  @Column({
    comment:
      'Giá trị của trường validityDate trong bản ghi SupplierQuotationVersion.',
    name: 'validity_date',
    type: 'date',
  })
  validityDate!: string;

  @Column({
    comment:
      'Giá trị của trường leadTimeDays trong bản ghi SupplierQuotationVersion.',
    name: 'lead_time_days',
    type: 'int',
    nullable: true,
  })
  leadTimeDays!: number | null;

  @Column({
    comment:
      'Giá trị của trường totalAmount trong bản ghi SupplierQuotationVersion.',
    name: 'total_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  totalAmount!: string;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường submittedAt.',
    name: 'submitted_at',
    type: timestampColumnType,
  })
  submittedAt!: Date;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường submittedByUserId.',
    name: 'submitted_by_user_id',
    type: 'uuid',
  })
  submittedByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotationVersion.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
