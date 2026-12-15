import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

/**
 * Per-user preference value (e.g. table appearance). Identity is
 * always derived from the JWT on the server — tenantId is stored
 * denormalized from the token tenant at write time, never trusted
 * from the client payload.
 */
@Entity({ name: 'user_preferences' })
@Index('IDX_user_preferences_user_key', ['userId', 'key'], { unique: true })
export class UserPreference {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của bản ghi tùy chọn người dùng.',
  })
  id!: string;

  @Column({
    comment:
      'Tenant của người dùng tại thời điểm lưu (lấy từ JWT, không nhận từ client).',
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId!: string | null;

  @Column({
    comment: 'Người dùng sở hữu tùy chọn này (lấy từ JWT).',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    comment: 'Khóa tùy chọn (VD: tableAppearance).',
    type: 'varchar',
    length: 128,
  })
  key!: string;

  @Column({
    comment: 'Giá trị tùy chọn dạng JSON.',
    type: 'simple-json',
  })
  value!: Record<string, unknown>;

  @Column({
    comment: 'Phiên bản cấu hình, tăng mỗi lần cập nhật.',
    type: 'int',
    default: 1,
  })
  version!: number;

  @CreateDateColumn({
    comment: 'Thời điểm tạo tùy chọn.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật tùy chọn gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
