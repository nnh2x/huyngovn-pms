import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

@Entity({ name: 'goods_return_events' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
export class GoodsReturnEvent {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của goods return event.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu goods return event.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh goods return liên quan.',
    name: 'goods_return_id',
    type: 'uuid',
  })
  goodsReturnId!: string;

  @Column({
    comment: 'Giá trị actor role của goods return event.',
    name: 'actor_role',
    type: 'varchar',
    length: 16,
  })
  actorRole!: 'buyer' | 'supplier';

  @Column({
    comment: 'Định danh actor user liên quan.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Giá trị event type của goods return event.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: string;

  @Column({
    comment: 'Giá trị message của goods return event.',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  message!: string | null;

  @Column({
    comment: 'Giá trị credit note reference của goods return event.',
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    comment: 'Giá trị idempotency key của goods return event.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo goods return event.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
