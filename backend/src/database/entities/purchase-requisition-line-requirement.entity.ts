import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type RfqRequirementLevel = 'required' | 'optional';

/** Per-PR-line RFQ information/document requirement configuration. */
@Entity({ name: 'purchase_requisition_line_requirements' })
@Index(['purchaseRequisitionLineId', 'templateVersionId'], { unique: true })
@Index(['tenantId', 'purchaseRequisitionLineId'])
export class PurchaseRequisitionLineRequirement {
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
    comment: 'Dòng PR (purchase_requisition_lines) mà yêu cầu gắn vào.',
    name: 'purchase_requisition_line_id',
    type: 'uuid',
  })
  purchaseRequisitionLineId!: string;

  @Column({
    comment: 'Biểu mẫu RFQ_PR_ITEM_REQUIREMENT được chọn.',
    name: 'template_id',
    type: 'uuid',
  })
  templateId!: string;

  @Column({
    comment: 'Phiên bản biểu mẫu đã chốt cho yêu cầu này.',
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
      'Ghi đè Required/Optional theo từng field trong phạm vi PR Line (JSON: fieldKey -> {required}).',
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

  @Column({
    comment: 'Thứ tự hiển thị yêu cầu trên dòng PR.',
    name: 'display_order',
    type: 'integer',
    default: 0,
  })
  displayOrder!: number;

  @Column({
    comment: 'Người dùng tạo bản ghi.',
    name: 'created_by',
    type: 'uuid',
    nullable: true,
  })
  createdBy!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @Column({
    comment: 'Người dùng cập nhật bản ghi gần nhất.',
    name: 'updated_by',
    type: 'uuid',
    nullable: true,
  })
  updatedBy!: string | null;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật bản ghi gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
