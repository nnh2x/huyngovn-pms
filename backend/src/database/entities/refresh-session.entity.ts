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
    comment: 'Định danh duy nhất của refresh session.',
  })
  id!: string;

  @Column({
    comment: 'Định danh user liên quan.',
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
    comment: 'Giá trị token hash của refresh session.',
    name: 'token_hash',
    type: 'varchar',
    length: 64,
  })
  tokenHash!: string;

  @Column({
    comment: 'Thời điểm diễn ra thao tác expires trên refresh session.',
    name: 'expires_at',
    type: timestampColumnType,
  })
  expiresAt!: Date;

  @Column({
    comment: 'Thời điểm diễn ra thao tác revoked trên refresh session.',
    name: 'revoked_at',
    type: timestampColumnType,
    nullable: true,
  })
  revokedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo refresh session.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
