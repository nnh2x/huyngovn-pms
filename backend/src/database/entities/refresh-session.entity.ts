import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';
import { User } from './user.entity';

@Entity({ name: 'refresh_sessions' })
export class RefreshSession {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh duy nhất của phiên làm mới đăng nhập.',
  })
  id!: string;

  @Column({
    comment: 'Định danh người dùng của phiên làm mới đăng nhập.',
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, (user) => user.refreshSessions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Index()
  @Column({
    comment: 'Giá trị băm của refresh token dùng để xác thực và thu hồi phiên.',
    name: 'token_hash',
    type: 'varchar',
    length: 64,
  })
  tokenHash!: string;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác hết hạn đối với phiên làm mới đăng nhập.',
    name: 'expires_at',
    type: timestampColumnType,
  })
  expiresAt!: Date;

  @Column({
    comment:
      'Thời điểm hoàn tất thao tác thu hồi đối với phiên làm mới đăng nhập.',
    name: 'revoked_at',
    type: timestampColumnType,
    nullable: true,
  })
  revokedAt!: Date | null;

  @Column({
    comment: 'Địa chỉ IP ghi nhận tại thời điểm tạo phiên đăng nhập.',
    name: 'ip_address',
    type: 'varchar',
    length: 45,
    nullable: true,
  })
  ipAddress!: string | null;

  @Column({
    comment: 'User-Agent của trình duyệt tại thời điểm tạo phiên đăng nhập.',
    name: 'user_agent',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  userAgent!: string | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo phiên làm mới đăng nhập.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
