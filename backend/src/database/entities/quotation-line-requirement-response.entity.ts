import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type QuotationRequirementCompletionStatus =
  'not_started' | 'in_progress' | 'completed' | 'invalid';
export type QuotationDocumentReviewStatus =
  'not_reviewed' | 'accepted' | 'rejected' | 'clarification_required';

/**
 * Link between a supplier quotation line and its dynamic-form response for
 * one inherited RFQ requirement. Answers/attachments themselves live in
 * the shared information_* response tables (no duplicated storage).
 */
@Entity({ name: 'quotation_line_requirement_responses' })
@Index(['quotationLineId', 'rfqLineRequirementId'], { unique: true })
@Index(['tenantId', 'quotationLineId'])
export class QuotationLineRequirementResponse {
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
    comment: 'Dòng báo giá của Supplier (supplier_quotation_lines).',
    name: 'quotation_line_id',
    type: 'uuid',
  })
  quotationLineId!: string;

  @Column({
    comment: 'Yêu cầu trên RFQ Line mà Supplier đang trả lời.',
    name: 'rfq_line_requirement_id',
    type: 'uuid',
  })
  rfqLineRequirementId!: string;

  @Column({
    comment:
      'Phản hồi động dùng chung (information_responses) của Supplier cho yêu cầu này.',
    name: 'response_id',
    type: 'uuid',
    nullable: true,
  })
  responseId!: string | null;

  @Column({
    comment:
      'Phiên bản phản hồi đã nộp được khóa cùng quotation version (information_response_versions).',
    name: 'response_version_id',
    type: 'uuid',
    nullable: true,
  })
  responseVersionId!: string | null;

  @Column({
    comment:
      'Trạng thái hoàn thành biểu mẫu: not_started, in_progress, completed hoặc invalid.',
    name: 'completion_status',
    type: 'varchar',
    length: 24,
    default: 'not_started',
  })
  completionStatus!: QuotationRequirementCompletionStatus;

  @Column({
    comment:
      'Trạng thái Buyer rà soát chứng từ: not_reviewed, accepted, rejected hoặc clarification_required.',
    name: 'document_review_status',
    type: 'varchar',
    length: 24,
    default: 'not_reviewed',
  })
  documentReviewStatus!: QuotationDocumentReviewStatus;

  @Column({
    comment: 'Thời điểm Supplier nộp phản hồi yêu cầu này.',
    name: 'submitted_at',
    type: timestampColumnType,
    nullable: true,
  })
  submittedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
