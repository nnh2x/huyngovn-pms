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
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'revoked';

@Entity({ name: 'sourcing_event_supplier_invitations' })
@Index(['sourcingEventId', 'buyerSupplierRelationshipId'], { unique: true })
export class SourcingEventSupplierInvitation {
  @PrimaryGeneratedColumn('uuid', {
    comment:
      'Định danh duy nhất của lời mời nhà cung cấp tham gia tìm nguồn cung.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant sở hữu và phân vùng dữ liệu của lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh sự kiện tìm nguồn cung của lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @Column({
    comment:
      'Định danh quan hệ bên mua và nhà cung cấp của lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'buyer_supplier_relationship_id',
    type: 'uuid',
  })
  buyerSupplierRelationshipId!: string;

  @Column({
    comment:
      'Định danh tenant của nhà cung cấp của lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment:
      'Trạng thái xử lý hiện tại của lời mời nhà cung cấp tham gia tìm nguồn cung.',
    type: 'varchar',
    length: 16,
    default: 'pending',
  })
  status!: SourcingSupplierInvitationStatus;

  @Column({
    comment:
      'Người dùng thực hiện thao tác gửi lời mời trên lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'invited_by_user_id',
    type: 'uuid',
  })
  invitedByUserId!: string;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác phản hồi đối với lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'responded_at',
    type: timestampColumnType,
    nullable: true,
  })
  respondedAt!: Date | null;

  @Column({
    comment:
      'Người dùng thực hiện thao tác phản hồi trên lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'responded_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  respondedByUserId!: string | null;

  @Column({
    comment: 'Khóa nhận diện đợt gửi lời mời để tránh gửi trùng.',
    name: 'invite_batch_key',
    type: 'varchar',
    length: 128,
  })
  inviteBatchKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo lời mời nhà cung cấp tham gia tìm nguồn cung.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment:
      'Thời điểm cập nhật lời mời nhà cung cấp tham gia tìm nguồn cung gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
