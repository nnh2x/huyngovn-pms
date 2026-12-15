import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

/**
 * Per-user priority pin on a sourcing event (RFQ/RFP). Personal to the
 * pinning user: it only reorders/highlights the event in that user's
 * list; other users neither see nor are affected by it.
 */
@Entity({ name: 'user_sourcing_event_pins' })
@Index(['userId', 'sourcingEventId'], { unique: true })
export class UserSourcingEventPin {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của dấu ưu tiên RFQ của người dùng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của dấu ưu tiên.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Người dùng đánh dấu ưu tiên RFQ.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    comment: 'Sự kiện tìm nguồn cung (RFQ/RFP) được đánh dấu ưu tiên.',
    name: 'sourcing_event_id',
    type: 'uuid',
  })
  sourcingEventId!: string;

  @CreateDateColumn({
    comment: 'Thời điểm người dùng đánh dấu ưu tiên.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
