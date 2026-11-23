import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'purchase_order_generations' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class PurchaseOrderGeneration {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi PurchaseOrderGeneration.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi PurchaseOrderGeneration.',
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
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường awardId.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi PurchaseOrderGeneration.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường deliveryLocationId.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment:
      'Giá trị của trường paymentTerms trong bản ghi PurchaseOrderGeneration.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment: 'Định danh người dùng được ghi nhận bởi trường createdByUserId.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi PurchaseOrderGeneration.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
