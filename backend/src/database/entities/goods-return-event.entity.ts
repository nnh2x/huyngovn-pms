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
    comment: 'Định danh duy nhất của bản ghi GoodsReturnEvent.',
  })
  id!: string;

  @Column({
    comment: 'Định danh tenant sở hữu bản ghi GoodsReturnEvent.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường goodsReturnId.',
    name: 'goods_return_id',
    type: 'uuid',
  })
  goodsReturnId!: string;

  @Column({
    comment: 'Giá trị của trường actorRole trong bản ghi GoodsReturnEvent.',
    name: 'actor_role',
    type: 'varchar',
    length: 16,
  })
  actorRole!: 'buyer' | 'supplier';

  @Column({
    comment:
      'Định danh bản ghi liên quan được tham chiếu bởi trường actorUserId.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Giá trị của trường eventType trong bản ghi GoodsReturnEvent.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: string;

  @Column({
    comment: 'Giá trị của trường message trong bản ghi GoodsReturnEvent.',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  message!: string | null;

  @Column({
    comment:
      'Giá trị của trường creditNoteReference trong bản ghi GoodsReturnEvent.',
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    comment:
      'Giá trị của trường idempotencyKey trong bản ghi GoodsReturnEvent.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi GoodsReturnEvent.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
