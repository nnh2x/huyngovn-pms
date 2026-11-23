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
    comment: 'Định danh duy nhất của bản ghi SourcingEventSupplierInvitation.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi SourcingEventSupplierInvitation.',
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
      'Định danh bản ghi liên quan được tham chiếu bởi trường buyerSupplierRelationshipId.',
    name: 'buyer_supplier_relationship_id',
    type: 'uuid',
  })
  buyerSupplierRelationshipId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường supplierTenantId.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Trạng thái hiện tại của bản ghi SourcingEventSupplierInvitation.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: SourcingSupplierInvitationStatus;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường invitedByUserId.',
    name: 'invited_by_user_id',
    type: 'uuid',
  })
  invitedByUserId!: string;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường respondedAt.',
    name: 'responded_at',
    type: timestampColumnType,
    nullable: true,
  })
  respondedAt!: Date | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường respondedByUserId.',
    name: 'responded_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  respondedByUserId!: string | null;

  @Column({
    comment:
      'Giá trị của trường inviteBatchKey trong bản ghi SourcingEventSupplierInvitation.',
    name: 'invite_batch_key',
    type: 'varchar',
    length: 128,
  })
  inviteBatchKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi SourcingEventSupplierInvitation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật bản ghi SourcingEventSupplierInvitation gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
