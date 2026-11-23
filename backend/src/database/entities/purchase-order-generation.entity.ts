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
    comment: 'Định danh duy nhất của purchase order generation.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu purchase order generation.',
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
    comment: 'Định danh award liên quan.',
    name: 'award_id',
    type: 'uuid',
  })
  awardId!: string;

  @Column({
    comment: 'Giá trị idempotency key của purchase order generation.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @Column({
    comment: 'Định danh delivery location liên quan.',
    name: 'delivery_location_id',
    type: 'uuid',
    nullable: true,
  })
  deliveryLocationId!: string | null;

  @Column({
    comment: 'Giá trị payment terms của purchase order generation.',
    name: 'payment_terms',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  paymentTerms!: string | null;

  @Column({
    comment:
      'Định danh người dùng thực hiện thao tác created trên purchase order generation.',
    name: 'created_by_user_id',
    type: 'uuid',
  })
  createdByUserId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo purchase order generation.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
