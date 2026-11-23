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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi SupplierQuotationEvaluationScore.',
  })
  id!: string;

  @Column({
    comment:
      'Định danh tenant sở hữu bản ghi SupplierQuotationEvaluationScore.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierQuotationId.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường criterionId.',
    name: 'criterion_id',
    type: 'uuid',
  })
  criterionId!: string;

  @Column({
    comment:
      'Giá trị của trường score trong bản ghi SupplierQuotationEvaluationScore.',
    type: 'decimal',
    precision: 5,
    scale: 2,
  })
  score!: string;

  @Column({
    comment: 'Cờ trạng thái được biểu diễn bởi trường isCompliant.',
    name: 'is_compliant',
    type: 'boolean',
    nullable: true,
  })
  isCompliant!: boolean | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường evaluatedByUserId.',
    name: 'evaluated_by_user_id',
    type: 'uuid',
  })
  evaluatedByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SupplierQuotationEvaluationScore.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật bản ghi SupplierQuotationEvaluationScore gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
