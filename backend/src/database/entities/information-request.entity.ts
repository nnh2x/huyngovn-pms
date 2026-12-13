import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { InformationTemplateType } from './information-template.entity';

export type InformationRequestStatus =
  | 'draft'
  | 'open'
  | 'in_progress'
  | 'under_review'
  | 'completed'
  | 'closed'
  | 'cancelled';
export type InformationResponseScope =
  | 'per_user'
  | 'per_department'
  | 'per_team'
  | 'per_supplier'
  | 'per_supplier_item'
  | 'multiple';

@Entity({ name: 'information_requests' })
@Index(['tenantId', 'requestCode'], { unique: true })
export class InformationRequest {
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
    comment: 'Mã yêu cầu/khảo sát duy nhất trong tenant.',
    name: 'request_code',
    type: 'varchar',
    length: 64,
  })
  requestCode!: string;
  @Column({
    comment: 'Tiêu đề yêu cầu/khảo sát.',
    type: 'varchar',
    length: 255,
  })
  title!: string;
  @Column({
    comment:
      'Loại nghiệp vụ: information_request, demand_survey, market_survey, supplier_assessment hoặc general_survey.',
    name: 'request_type',
    type: 'varchar',
    length: 32,
  })
  requestType!: InformationTemplateType;
  @Index()
  @Column({
    comment: 'Biểu mẫu được dùng để tạo yêu cầu.',
    name: 'template_id',
    type: 'uuid',
    nullable: true,
  })
  templateId!: string | null;
  @Index()
  @Column({
    comment:
      'Phiên bản biểu mẫu đã chốt cho yêu cầu này (không thay đổi sau phát hành).',
    name: 'template_version_id',
    type: 'uuid',
  })
  templateVersionId!: string;
  @Column({
    comment: 'Mô tả chi tiết của bản ghi.',
    type: 'text',
    nullable: true,
  })
  description!: string | null;
  @Column({
    comment: 'Mục đích thu thập thông tin.',
    type: 'text',
    nullable: true,
  })
  purpose!: string | null;
  @Column({
    comment: 'Mức ưu tiên: low, normal, high hoặc urgent.',
    type: 'varchar',
    length: 16,
    default: 'normal',
  })
  priority!: string;
  @Column({
    comment: 'Người dùng sở hữu/quản lý bản ghi.',
    name: 'owner_id',
    type: 'uuid',
  })
  ownerId!: string;
  @Column({
    comment: 'Trạng thái xử lý hiện tại của bản ghi.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: InformationRequestStatus;
  @Column({
    comment:
      'Phạm vi phản hồi: per_user, per_department, per_team, per_supplier, per_supplier_item hoặc multiple.',
    name: 'response_scope',
    type: 'varchar',
    length: 32,
    default: 'per_user',
  })
  responseScope!: InformationResponseScope;
  @Column({
    comment: 'Ngày bắt đầu chấp nhận phản hồi.',
    name: 'start_date',
    type: timestampColumnType,
    nullable: true,
  })
  startDate!: Date | null;
  @Column({
    comment: 'Hạn cuối phản hồi.',
    name: 'due_date',
    type: timestampColumnType,
    nullable: true,
  })
  dueDate!: Date | null;
  @Column({
    comment:
      'Đối tượng nhận dự kiến cấu hình trước phát hành (dạng JSON); khi phát hành sẽ chuyển thành assignment snapshot.',
    type: 'simple-json',
    nullable: true,
  })
  audience!: Array<Record<string, unknown>> | null;
  @Column({
    comment: 'Danh sách người đánh giá được chỉ định (JSON array các user id).',
    name: 'reviewer_ids',
    type: 'simple-json',
    default: '[]',
  })
  reviewerIds!: string[];
  @Column({
    comment: 'Cấu hình nhắc hạn (enabled, beforeDays…) dạng JSON.',
    name: 'reminder_config',
    type: 'simple-json',
    nullable: true,
  })
  reminderConfig!: Record<string, unknown> | null;
  @Column({
    comment:
      'Ánh xạ fieldKey → vai trò nghiệp vụ cho tổng hợp nhu cầu/đánh giá (JSON).',
    name: 'semantic_mapping',
    type: 'simple-json',
    nullable: true,
  })
  semanticMapping!: Record<string, string> | null;
  @Column({
    comment:
      'Tệp bổ sung kèm theo yêu cầu do người tạo cung cấp (metadata JSON).',
    name: 'supporting_attachments',
    type: 'simple-json',
    nullable: true,
  })
  supportingAttachments!: Array<Record<string, unknown>> | null;
  @Column({
    comment: 'Thời điểm phát hành yêu cầu.',
    name: 'published_at',
    type: timestampColumnType,
    nullable: true,
  })
  publishedAt!: Date | null;
  @Column({
    comment: 'Thời điểm đóng yêu cầu.',
    name: 'closed_at',
    type: timestampColumnType,
    nullable: true,
  })
  closedAt!: Date | null;
  @Column({
    comment: 'Thời điểm hủy yêu cầu.',
    name: 'cancelled_at',
    type: timestampColumnType,
    nullable: true,
  })
  cancelledAt!: Date | null;
  @Column({
    comment: 'Người dùng tạo bản ghi.',
    name: 'created_by',
    type: 'uuid',
    nullable: true,
  })
  createdBy!: string | null;
  @Column({
    comment: 'Người dùng cập nhật bản ghi gần nhất.',
    name: 'updated_by',
    type: 'uuid',
    nullable: true,
  })
  updatedBy!: string | null;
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
