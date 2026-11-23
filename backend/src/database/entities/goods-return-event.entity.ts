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
    comment: 'Định danh duy nhất của sự kiện trả hàng.',
  })
  id!: string;

  @Column({
    comment: 'Tenant sở hữu và phân vùng dữ liệu của sự kiện trả hàng.',
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    comment: 'Định danh phiếu trả hàng của sự kiện trả hàng.',
    name: 'goods_return_id',
    type: 'uuid',
  })
  goodsReturnId!: string;

  @Column({
    comment: 'Vai trò nghiệp vụ của người thực hiện sự kiện.',
    name: 'actor_role',
    type: 'varchar',
    length: 16,
  })
  actorRole!: 'buyer' | 'supplier';

  @Column({
    comment: 'Định danh người dùng thực hiện sự kiện của sự kiện trả hàng.',
    name: 'actor_user_id',
    type: 'uuid',
  })
  actorUserId!: string;

  @Column({
    comment: 'Loại sự kiện nghiệp vụ đã phát sinh.',
    name: 'event_type',
    type: 'varchar',
    length: 32,
  })
  eventType!: string;

  @Column({
    comment: 'Nội dung mô tả chi tiết của sự kiện hoặc phản hồi.',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  message!: string | null;

  @Column({
    comment: 'Số tham chiếu chứng từ giảm trừ do nhà cung cấp phát hành.',
    name: 'credit_note_reference',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  creditNoteReference!: string | null;

  @Column({
    comment: 'Khóa chống xử lý lặp lại cùng một yêu cầu nghiệp vụ.',
    name: 'idempotency_key',
    type: 'varchar',
    length: 128,
  })
  idempotencyKey!: string;

  @CreateDateColumn({
    comment: 'Thời điểm tạo sự kiện trả hàng.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
