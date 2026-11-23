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
    comment: 'Định danh duy nhất của supplier quotation evaluation score.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu supplier quotation evaluation score.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh supplier quotation liên quan.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh criterion liên quan.',
    name: 'criterion_id',
    type: 'uuid',
  })
  criterionId!: string;

  @Column({
    comment: 'Giá trị score của supplier quotation evaluation score.',
    type: 'decimal',
    precision: 5,
    scale: 2,
  })
  score!: string;

  @Column({
    comment:
      'Cho biết supplier quotation evaluation score có ở trạng thái compliant hay không.',
    name: 'is_compliant',
    type: 'boolean',
    nullable: true,
  })
  isCompliant!: boolean | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác evaluated trên supplier quotation evaluation score.',
    name: 'evaluated_by_user_id',
    type: 'uuid',
  })
  evaluatedByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo supplier quotation evaluation score.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật supplier quotation evaluation score gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
