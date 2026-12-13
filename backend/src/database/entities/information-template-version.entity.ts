import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type InformationTemplateVersionStatus =
  'draft' | 'published' | 'archived';

@Entity({ name: 'information_template_versions' })
@Index(['templateId', 'versionNumber'], { unique: true })
export class InformationTemplateVersion {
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
    comment: 'Biểu mẫu cha chứa phiên bản này.',
    name: 'template_id',
    type: 'uuid',
  })
  templateId!: string;
  @Column({
    comment: 'Số thứ tự phiên bản trong biểu mẫu (1, 2, 3…).',
    name: 'version_number',
    type: 'integer',
  })
  versionNumber!: number;
  @Column({
    comment: 'Trạng thái xử lý hiện tại của bản ghi.',
    type: 'varchar',
    length: 16,
    default: 'draft',
  })
  status!: InformationTemplateVersionStatus;
  // Full immutable schema snapshot (sections/fields/logic/scoring/semantic mapping).
  @Column({
    comment:
      'Toàn bộ schema biểu mẫu (section, field, điều kiện, chấm điểm, semantic mapping) dạng JSONB; bất biến khi đã phát hành.',
    type: 'simple-json',
  })
  schema!: Record<string, unknown>;
  @Column({
    comment: 'Tổng số trường câu hỏi trong phiên bản.',
    name: 'field_count',
    type: 'integer',
    default: 0,
  })
  fieldCount!: number;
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
    comment: 'Người dùng phát hành phiên bản này.',
    name: 'published_by',
    type: 'uuid',
    nullable: true,
  })
  publishedBy!: string | null;
  @Column({
    comment: 'Thời điểm phát hành phiên bản này.',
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
