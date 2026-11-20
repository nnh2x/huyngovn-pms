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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sourcing_event_id', type: 'uuid' })
  sourcingEventId!: string;

  @Column({ name: 'stored_document_id', type: 'uuid' })
  storedDocumentId!: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  label!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
