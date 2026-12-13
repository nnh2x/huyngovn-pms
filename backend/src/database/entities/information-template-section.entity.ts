import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_template_sections' })
@Index(['versionId', 'sectionKey'], { unique: true })
export class InformationTemplateSection {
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
    comment: 'Phiên bản biểu mẫu chứa section này.',
    name: 'version_id',
    type: 'uuid',
  })
  versionId!: string;
  @Column({
    comment: 'Khóa ổn định của section trong phiên bản (duy nhất).',
    name: 'section_key',
    type: 'varchar',
    length: 64,
  })
  sectionKey!: string;
  @Column({
    comment: 'Tiêu đề hiển thị của section.',
    type: 'varchar',
    length: 255,
  })
  title!: string;
  @Column({
    comment: 'Mô tả chi tiết của bản ghi.',
    type: 'text',
    nullable: true,
  })
  description!: string | null;
  @Column({
    comment: 'Thứ tự hiển thị của section.',
    name: 'sort_order',
    type: 'integer',
    default: 0,
  })
  sortOrder!: number;
  @Column({
    comment:
      'Cho phép nhập nhiều nhóm dữ liệu cùng cấu trúc trong section hay không.',
    type: 'boolean',
    default: false,
  })
  repeatable!: boolean;
  @Column({
    comment: 'Số dòng/nhóm tối thiểu khi section lặp lại.',
    name: 'min_rows',
    type: 'integer',
    nullable: true,
  })
  minRows!: number | null;
  @Column({
    comment: 'Số dòng/nhóm tối đa khi section lặp lại.',
    name: 'max_rows',
    type: 'integer',
    nullable: true,
  })
  maxRows!: number | null;
  @Column({
    comment:
      'Điều kiện hiển thị section (conditional logic) dạng JSON, null = luôn hiển thị.',
    type: 'simple-json',
    nullable: true,
  })
  visibility!: Record<string, unknown> | null;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
