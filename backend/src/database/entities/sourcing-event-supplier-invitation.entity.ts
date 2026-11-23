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
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của sourcing event supplier invitation.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu sourcing event supplier invitation.',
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
    comment: 'Định danh buyer supplier relationship liên quan.',
    name: 'buyer_supplier_relationship_id',
    type: 'uuid',
  })
  buyerSupplierRelationshipId!: string;

  @Column({
    comment: 'Định danh supplier tenant liên quan.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Trạng thái hiện tại của sourcing event supplier invitation.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: SourcingSupplierInvitationStatus;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác invited trên sourcing event supplier invitation.',
    name: 'invited_by_user_id',
    type: 'uuid',
  })
  invitedByUserId!: string;

  @Column({
    comment:
      'Thời điểm diễn ra thao tác responded trên sourcing event supplier invitation.',
    name: 'responded_at',
    type: timestampColumnType,
    nullable: true,
  })
  respondedAt!: Date | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác responded trên sourcing event supplier invitation.',
    name: 'responded_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  respondedByUserId!: string | null;

  @Column({
    comment: 'Giá trị invite batch key của sourcing event supplier invitation.',
    name: 'invite_batch_key',
    type: 'varchar',
    length: 128,
  })
  inviteBatchKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sourcing event supplier invitation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật sourcing event supplier invitation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
