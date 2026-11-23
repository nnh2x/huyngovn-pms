import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { ApprovalWorkflowStep } from './approval-workflow-step.entity';

export type ApprovalDocumentType =
  | 'purchase_requisition'
  | 'purchase_order'
  | 'budget_adjustment'
  | 'cancellation';

export type ApprovalWorkflowDefinitionStatus = 'draft' | 'active' | 'retired';

@Entity({ name: 'approval_workflow_definitions' })
@Index(['tenantId', 'documentType', 'name', 'version'], { unique: true })
@Index(['tenantId', 'documentType', 'name', 'status'])
export class ApprovalWorkflowDefinition {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của định nghĩa quy trình phê duyệt.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của định nghĩa quy trình phê duyệt.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Loại chứng từ được đưa vào quy trình phê duyệt.',
    name: 'document_type',
    type: 'varchar',
    length: 32,
  })
  documentType!: ApprovalDocumentType;

  @Column({
    comment: 'Tên hiển thị của bản ghi.',
    type: 'varchar',
    length: 128,
  })
  name!: string;

  @Column({
    comment: 'Số phiên bản của cấu hình hoặc chính sách.',
    type: 'int',
  })
  version!: number;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của định nghĩa quy trình phê duyệt.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: ApprovalWorkflowDefinitionStatus;

  @Column({
    comment: 'Định danh đơn vị tổ chức của định nghĩa quy trình phê duyệt.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment: 'Định danh trung tâm chi phí của định nghĩa quy trình phê duyệt.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment: 'Giá trị tiền min của định nghĩa quy trình phê duyệt.',
    name: 'min_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  minAmount!: string | null;

  @Column({
    comment: 'Giá trị tiền max của định nghĩa quy trình phê duyệt.',
    name: 'max_amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
    nullable: true,
  })
  maxAmount!: string | null;

  @Column({
    comment:
      'Định danh định nghĩa quy trình tiền nhiệm của định nghĩa quy trình phê duyệt.',
    name: 'predecessor_definition_id',
    type: 'uuid',
    nullable: true,
  })
  predecessorDefinitionId!: string | null;

  @OneToMany(() => ApprovalWorkflowStep, (step) => step.definition)
  steps!: ApprovalWorkflowStep[];

  @CreateDateColumn({
    comment: 'Thời điểm tạo định nghĩa quy trình phê duyệt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật định nghĩa quy trình phê duyệt gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
