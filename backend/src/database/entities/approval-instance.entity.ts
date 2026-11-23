import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { ApprovalDocumentType } from './approval-workflow-definition.entity';

export type ApprovalInstanceStatus =
  'in_progress' | 'approved' | 'rejected' | 'cancelled' | 'returned';

@Entity({ name: 'approval_instances' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['tenantId', 'documentType', 'documentId'])
export class ApprovalInstance {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiên phê duyệt.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của phiên phê duyệt.',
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
    comment: 'Định danh chứng từ nghiệp vụ của phiên phê duyệt.',
    name: 'document_id',
    type: 'uuid',
  })
  documentId!: string;

  @Column({
    comment: 'Định danh định nghĩa quy trình phê duyệt của phiên phê duyệt.',
    name: 'workflow_definition_id',
    type: 'uuid',
  })
  workflowDefinitionId!: string;

  @Column({
    comment:
      'Phiên bản định nghĩa quy trình được chụp tại lúc khởi tạo phê duyệt.',
    name: 'workflow_definition_version',
    type: 'int',
  })
  workflowDefinitionVersion!: number;

  @Column({
    comment: 'Tên quy trình phê duyệt được áp dụng.',
    name: 'workflow_name',
    type: 'varchar',
    length: 128,
  })
  workflowName!: string;

  @Column({
    comment: 'Trạng thái xử lý hiện tại của phiên phê duyệt.',
    type: 'varchar',
    length: 24,
    default: 'in_progress',
  })
  status!: ApprovalInstanceStatus;

  @Column({
    comment: 'Chỉ số bước phê duyệt đang chờ xử lý.',
    name: 'current_step_index',
    type: 'int',
  })
  currentStepIndex!: number;

  @Column({
    comment: 'Số tiền phát sinh hoặc được yêu cầu xử lý trong nghiệp vụ.',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  amount!: string;

  @Column({
    comment: 'Định danh đơn vị tổ chức của phiên phê duyệt.',
    name: 'org_unit_id',
    type: 'uuid',
    nullable: true,
  })
  orgUnitId!: string | null;

  @Column({
    comment: 'Định danh trung tâm chi phí của phiên phê duyệt.',
    name: 'cost_center_id',
    type: 'uuid',
    nullable: true,
  })
  costCenterId!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Người dùng thực hiện thao tác gửi yêu cầu trên phiên phê duyệt.',
    name: 'requested_by_user_id',
    type: 'uuid',
  })
  requestedByUserId!: string;

  @Column({
    comment: 'Thời điểm hoàn tất thao tác hoàn tất đối với phiên phê duyệt.',
    name: 'completed_at',
    type: timestampColumnType,
    nullable: true,
  })
  completedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiên phê duyệt.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật phiên phê duyệt gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
