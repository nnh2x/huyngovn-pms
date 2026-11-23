import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'sourcing_event_attachments' })
@Index(['sourcingEventId', 'storedDocumentId'], { unique: true })
export class SourcingEventAttachment {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sourcing event attachment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu sourcing event attachment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh sourcing event liên quan.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment: 'Định danh stored document liên quan.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment: 'Giá trị label của sourcing event attachment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sourcing event attachment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
