import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'information_response_answers' })
@Index(['responseVersionId', 'fieldKey'])
export class InformationResponseAnswer {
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
    comment: 'Phiên bản đã nộp chứa câu trả lời này.',
    name: 'response_version_id',
    type: 'uuid',
  })
  responseVersionId!: string;
  @Column({
    comment: 'Section của câu hỏi.',
    name: 'section_key',
    type: 'varchar',
    length: 64,
  })
  sectionKey!: string;
  @Column({
    comment: 'Field của câu trả lời.',
    name: 'field_key',
    type: 'varchar',
    length: 64,
  })
  fieldKey!: string;
  @Column({
    comment: 'Kiểu dữ liệu của field tại thời điểm nộp.',
    name: 'field_type',
    type: 'varchar',
    length: 32,
  })
  fieldType!: string;
  @Column({
    comment:
      'Giá trị câu trả lời đầy đủ dạng JSONB (nguồn chính để truy vấn/tổng hợp).',
    name: 'value_json',
    type: 'simple-json',
    nullable: true,
  })
  valueJson!: unknown;
  @Column({
    comment: 'Giá trị dạng text đã trích để lọc/tìm kiếm (nếu là text).',
    name: 'value_text',
    type: 'text',
    nullable: true,
  })
  valueText!: string | null;
  @Column({
    comment: 'Giá trị dạng số đã trích để tổng hợp/tính toán (nếu là số).',
    name: 'value_number',
    type: 'decimal',
    precision: 24,
    scale: 6,
    nullable: true,
  })
  valueNumber!: string | null;
  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
