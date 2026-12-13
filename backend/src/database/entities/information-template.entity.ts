import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationTemplateType =
  | 'information_request'
  | 'demand_survey'
  | 'market_survey'
  | 'supplier_assessment'
  | 'general_survey'
  | 'rfq_pr_item_requirement';
export type InformationTemplateStatus = 'draft' | 'published' | 'archived';
export type InformationTargetType =
  'user' | 'supplier' | 'department' | 'team' | 'org_unit' | 'multiple';

@Entity({ name: 'information_templates' })
@Index(['tenantId', 'code'], { unique: true })
export class InformationTemplate {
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
    comment: 'Mã biểu mẫu duy nhất trong tenant.',
    type: 'varchar',
    length: 64,
  })
  code!: string;
  @Column({
    comment: 'Tên hiển thị của biểu mẫu.',
    type: 'varchar',
    length: 255,
  })
  name!: string;
  @Column({
    comment: 'Mô tả chi tiết của bản ghi.',
    type: 'text',
    nullable: true,
  })
  description!: string | null;
  @Column({
    comment:
      'Loại biểu mẫu: information_request, demand_survey, market_survey, supplier_assessment hoặc general_survey.',
    name: 'template_type',
    type: 'varchar',
    length: 32,
  })
  templateType!: InformationTemplateType;
  @Column({
    comment: 'Nhóm/phân loại biểu mẫu (tự do).',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  category!: string | null;
  @Column({
    comment:
      'Đối tượng hướng tới mặc định: user, supplier, department, team, org_unit hoặc multiple.',
    name: 'target_type',
    type: 'varchar',
    length: 32,
    default: 'multiple',
  })
  targetType!: InformationTargetType;
  @Column({
    comment: 'Người dùng sở hữu/quản lý bản ghi.',
    name: 'owner_id',
    type: 'uuid',
    nullable: true,
  })
  ownerId!: string | null;
  @Column({
    comment: 'Trạng thái xử lý hiện tại của bản ghi.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: InformationTemplateStatus;
  @Column({
    comment: 'Phiên bản hiện hành được dùng để tạo yêu cầu mới.',
    name: 'current_version_id',
    type: 'uuid',
    nullable: true,
  })
  currentVersionId!: string | null;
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
  @Column({
    comment: 'Người dùng phát hành biểu mẫu.',
    name: 'published_by',
    type: 'uuid',
    nullable: true,
  })
  publishedBy!: string | null;
  @Column({
    comment: 'Thời điểm phát hành biểu mẫu.',
    name: 'published_at',
    type: timestampColumnType,
    nullable: true,
  })
  publishedAt!: Date | null;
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
