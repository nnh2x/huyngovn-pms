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
    comment: 'Định danh duy nhất của bản ghi SourcingEventAttachment.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SourcingEventAttachment.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường sourcingEventId.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường storedDocumentId.',
    name: 'stored_document_id',
    type: 'uuid',
  })
  storedDocumentId!: string;

  @Column({
    comment: 'Giá trị của trường label trong bản ghi SourcingEventAttachment.',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  label!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SourcingEventAttachment.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
