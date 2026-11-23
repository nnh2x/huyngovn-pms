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
    comment: 'Định danh duy nhất của điểm đánh giá báo giá.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của điểm đánh giá báo giá.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh báo giá nhà cung cấp của điểm đánh giá báo giá.',
    name: 'supplier_quotation_id',
    type: 'uuid',
  })
  supplierQuotationId!: string;

  @Column({
    comment: 'Định danh tiêu chí đánh giá của điểm đánh giá báo giá.',
    name: 'criterion_id',
    type: 'uuid',
  })
  criterionId!: string;

  @Column({
    comment: 'Điểm số nhà cung cấp đạt được theo tiêu chí đánh giá.',
    type: 'decimal',
    precision: 5,
    scale: 2,
  })
  score!: string;

  @Column({
    comment: 'Cho biết báo giá có đáp ứng tiêu chí đánh giá hay không.',
    name: 'is_compliant',
    type: 'boolean',
    nullable: true,
  })
  isCompliant!: boolean | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác đánh giá trên điểm đánh giá báo giá.',
    name: 'evaluated_by_user_id',
    type: 'uuid',
  })
  evaluatedByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo điểm đánh giá báo giá.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật điểm đánh giá báo giá gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
