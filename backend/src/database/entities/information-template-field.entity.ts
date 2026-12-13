import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import type { InformationFieldOption } from '../../modules/information-survey/information-survey.types';

@Entity({ name: 'information_template_fields' })
@Index(['versionId', 'fieldKey'], { unique: true })
export class InformationTemplateField {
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
    comment: 'Phiên bản biểu mẫu chứa field này.',
    name: 'version_id',
    type: 'uuid',
  })
  versionId!: string;
  @Column({
    comment: 'Section chứa field này.',
    name: 'section_id',
    type: 'uuid',
    nullable: true,
  })
  sectionId!: string | null;
  @Column({
    comment: 'Khóa của section chứa field này.',
    name: 'section_key',
    type: 'varchar',
    length: 64,
  })
  sectionKey!: string;
  @Column({
    comment:
      'Khóa ổn định của field trong phiên bản (duy nhất, dùng để lưu câu trả lời).',
    name: 'field_key',
    type: 'varchar',
    length: 64,
  })
  fieldKey!: string;
  @Column({
    comment: 'Nhãn hiển thị của câu hỏi.',
    type: 'varchar',
    length: 255,
  })
  label!: string;
  @Column({
    comment:
      'Kiểu dữ liệu của field (short_text, number, file_upload, item_selector…).',
    name: 'field_type',
    type: 'varchar',
    length: 32,
  })
  fieldType!: string;
  @Column({
    comment: 'Bắt buộc nhập hay không.',
    type: 'boolean',
    default: false,
  })
  required!: boolean;
  @Column({
    comment: 'Thứ tự hiển thị của field trong section.',
    name: 'sort_order',
    type: 'integer',
    default: 0,
  })
  sortOrder!: number;
  @Column({
    comment: 'Danh sách lựa chọn cho trường chọn một/nhiều/dropdown dạng JSON.',
    type: 'simple-json',
    nullable: true,
  })
  options!: InformationFieldOption[] | null;
  @Column({
    comment: 'Nội dung hướng dẫn hiển thị cho người trả lời của câu hỏi này.',
    name: 'guide_text',
    type: 'text',
    nullable: true,
  })
  guideText!: string | null;
  @Column({
    comment:
      'Vai trò nghiệp vụ cho tổng hợp (itemId, quantity, expectedDate…) nếu ánh xạ ở cấp field.',
    name: 'semantic_role',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  semanticRole!: string | null;
  @Column({
    comment:
      'Tham chiếu master data cho field chọn (item, supplier, user, department, org_unit, cost_center).',
    name: 'master_data_ref',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  masterDataRef!: string | null;
  @Column({
    comment:
      'Cấu hình đầy đủ của field (validation, conditional, scoring…) dạng JSONB — bản chụp để render, các cột trên là bản chiếu truy vấn được.',
    type: 'simple-json',
  })
  config!: Record<string, unknown>;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
