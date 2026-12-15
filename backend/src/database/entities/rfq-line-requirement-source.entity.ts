import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

/** Source mapping when one RFQ line requirement consolidates several PR lines. */
@Entity({ name: 'rfq_line_requirement_sources' })
@Index(['rfqLineRequirementId'])
export class RfqLineRequirementSource {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi.',
  })
  id!: string;

  @Index()
  @Column({
    comment: 'Tenant sở hữu bản ghi (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Yêu cầu đã hợp nhất trên RFQ Line.',
    name: 'rfq_line_requirement_id',
    type: 'uuid',
  })
  rfqLineRequirementId!: string;

  @Column({
    comment:
      'Cấu hình yêu cầu gốc trên PR Line (purchase_requisition_line_requirements).',
    name: 'pr_line_requirement_id',
    type: 'uuid',
    nullable: true,
  })
  prLineRequirementId!: string | null;

  @Column({
    comment: 'Dòng PR nguồn (purchase_requisition_lines).',
    name: 'source_pr_line_id',
    type: 'uuid',
  })
  sourcePrLineId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
