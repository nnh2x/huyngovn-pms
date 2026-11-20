import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type SourcingSupplierInvitationStatus =
  'pending' | 'accepted' | 'declined';

@Entity({ name: 'sourcing_event_supplier_invitations' })
@Index(['sourcingEventId', 'buyerSupplierRelationshipId'], { unique: true })
export class SourcingEventSupplierInvitation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'sourcing_event_id', type: 'uuid' })
  sourcingEventId!: string;

  @Column({ name: 'buyer_supplier_relationship_id', type: 'uuid' })
  buyerSupplierRelationshipId!: string;

  @Column({ name: 'supplier_tenant_id', type: 'uuid' })
  supplierTenantId!: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status!: SourcingSupplierInvitationStatus;

  @Column({ name: 'invited_by_user_id', type: 'uuid' })
  invitedByUserId!: string;

  @Column({ name: 'responded_at', type: timestampColumnType, nullable: true })
  respondedAt!: Date | null;

  @Column({ name: 'responded_by_user_id', type: 'uuid', nullable: true })
  respondedByUserId!: string | null;

  @Column({ name: 'invite_batch_key', type: 'varchar', length: 128 })
  inviteBatchKey!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: timestampColumnType })
  updatedAt!: Date;
}
