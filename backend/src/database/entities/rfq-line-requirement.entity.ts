import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { RfqRequirementLevel } from './purchase-requisition-line-requirement.entity';

/**
 * Requirement snapshot on an RFQ line, inherited from PR line requirements
 * at RFQ creation. Immutable after the RFQ is sent to suppliers.
 */
@Entity({ name: 'rfq_line_requirements' })
@Index(['rfqLineId', 'templateVersionId'], { unique: true })
@Index(['tenantId', 'rfqLineId'])
export class RfqLineRequirement {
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

  @Index()
  @Column({
    comment: 'Dòng RFQ (sourcing_event_lines) mà yêu cầu được kế thừa vào.',
    name: 'rfq_line_id',
    type: 'uuid',
  })
  rfqLineId!: string;

  @Column({
    comment: 'Biểu mẫu nguồn của yêu cầu.',
    name: 'template_id',
    type: 'uuid',
  })
  templateId!: string;

  @Column({
    comment: 'Phiên bản biểu mẫu đã chốt tại thời điểm tạo RFQ (snapshot).',
    name: 'template_version_id',
    type: 'uuid',
  })
  templateVersionId!: string;

  @Column({
    comment: 'Mức yêu cầu: required (bắt buộc) hoặc optional (tùy chọn).',
    name: 'requirement_level',
    type: 'varchar',
    length: 16,
    default: 'optional',
  })
  requirementLevel!: RfqRequirementLevel;

  @Column({
    comment:
      'Ảnh chụp toàn bộ schema biểu mẫu tại thời điểm tạo RFQ (JSONB) để Supplier làm việc độc lập với thay đổi template gốc.',
    name: 'schema_snapshot',
    type: 'simple-json',
  })
  schemaSnapshot!: Record<string, unknown>;

  @Column({
    comment:
      'Ghi đè Required/Optional theo từng field đã hợp nhất từ các PR Line nguồn (JSON: fieldKey -> {required}).',
    name: 'field_overrides',
    type: 'simple-json',
    nullable: true,
  })
  fieldOverrides!: Record<string, { required?: boolean }> | null;

  @Column({
    comment: 'Hướng dẫn của Buyer hiển thị cho Supplier.',
    name: 'buyer_instructions',
    type: 'text',
    nullable: true,
  })
  buyerInstructions!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
