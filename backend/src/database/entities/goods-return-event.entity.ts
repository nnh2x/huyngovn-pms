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
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'goods_return_id', type: 'uuid' })
  goodsReturnId!: string;

  @Column({ name: 'actor_role', type: 'varchar', length: 16 })
  actorRole!: 'buyer' | 'supplier';

  @Column({ name: 'actor_user_id', type: 'uuid' })
  actorUserId!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 32 })
  eventType!: string;

  @Column({ type: 'varchar', length: 512, nullable: true })
  message!: string | null;

  @Column({
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey!: string;

  @CreateDateColumn({ name: 'created_at', type: timestampColumnType })
  createdAt!: Date;
}
