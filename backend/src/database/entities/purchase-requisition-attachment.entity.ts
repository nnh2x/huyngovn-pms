import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_requisition_attachments' })
@Index(['purchaseRequisitionId', 'storedDocumentId'], { unique: true })
export class PurchaseRequisitionAttachment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'purchase_requisition_id', type: 'uuid' })
  purchaseRequisitionId!: string;

  @Column({ name: 'stored_document_id', type: 'uuid' })
  storedDocumentId!: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  label!: string | null;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
