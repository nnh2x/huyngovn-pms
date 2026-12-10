import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'ai_conversations' })
@Index(['tenantId', 'userId', 'createdAt'])
export class AiConversation {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiên hội thoại AI.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu phiên hội thoại (phân vùng dữ liệu).',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Người dùng tạo phiên hội thoại.',
    name: 'user_id',
    type: 'uuid',
    nullable: true,
  })
  userId!: string | null;

  @Column({
    comment: 'Module nghiệp vụ của phiên hội thoại (vd: sourcing).',
    type: 'varchar',
    length: 64,
  })
  module!: string;

  @Column({
    comment: 'Loại thực thể ngữ cảnh của phiên hội thoại (vd: sourcing_event).',
    name: 'entity_type',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  entityType!: string | null;

  @Column({
    comment: 'Định danh thực thể ngữ cảnh của phiên hội thoại (vd: RFQ id).',
    name: 'entity_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  entityId!: string | null;

  @Column({
    comment: 'Tiêu đề phiên hội thoại.',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  title!: string | null;

  @Column({
    comment: 'Tóm tắt ngữ cảnh hội thoại để giảm dữ liệu gửi tới mô hình AI.',
    name: 'context_summary',
    type: 'text',
    nullable: true,
  })
  contextSummary!: string | null;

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
