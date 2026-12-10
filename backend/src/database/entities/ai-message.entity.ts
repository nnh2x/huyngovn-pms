import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type AiMessageRole = 'user' | 'assistant' | 'system';

@Entity({ name: 'ai_messages' })
@Index(['tenantId', 'conversationId', 'createdAt'])
export class AiMessage {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của tin nhắn AI.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu tin nhắn (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Phiên hội thoại chứa tin nhắn.',
    name: 'conversation_id',
    type: 'uuid',
  })
  conversationId!: string;

  @Column({
    comment: 'Lượt chạy agent tạo ra tin nhắn (nếu có).',
    name: 'run_id',
    type: 'uuid',
    nullable: true,
  })
  runId!: string | null;

  @Column({
    comment: 'Vai trò của tin nhắn (user hoặc assistant).',
    type: 'varchar',
    length: 16,
  })
  role!: AiMessageRole;

  @Column({ comment: 'Nội dung văn bản của tin nhắn.', type: 'text' })
  content!: string;

  @Column({
    comment:
      'Các khối giao diện cấu trúc (chart, bảng, khuyến nghị…) dạng JSON.',
    type: 'simple-json',
    nullable: true,
  })
  blocks!: Record<string, unknown>[] | null;

  @Column({
    comment: 'Nguồn dữ liệu chứng minh cho câu trả lời dạng JSON.',
    type: 'simple-json',
    nullable: true,
  })
  sources!: Record<string, unknown>[] | null;

  @Column({
    comment: 'Mô hình AI đã tạo tin nhắn (nếu có).',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  model!: string | null;

  @Column({
    comment: 'Số token đầu vào đã dùng (nếu nhà cung cấp trả về).',
    name: 'prompt_tokens',
    type: 'int',
    nullable: true,
  })
  promptTokens!: number | null;

  @Column({
    comment: 'Số token đầu ra đã dùng (nếu nhà cung cấp trả về).',
    name: 'completion_tokens',
    type: 'int',
    nullable: true,
  })
  completionTokens!: number | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
