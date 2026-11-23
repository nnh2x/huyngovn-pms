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
    comment: 'Định danh duy nhất của bản ghi RefreshSession.',
  })
  id!: string;

  @Column({
    comment: 'Định danh bản ghi liên quan được tham chiếu bởi trường userId.',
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
    comment: 'Giá trị của trường tokenHash trong bản ghi RefreshSession.',
    name: 'token_hash',
    type: 'varchar',
    length: 64,
  })
  tokenHash!: string;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường expiresAt.',
    name: 'expires_at',
    type: timestampColumnType,
  })
  expiresAt!: Date;

  @Column({
    comment: 'Thời điểm được ghi nhận bởi trường revokedAt.',
    name: 'revoked_at',
    type: timestampColumnType,
    nullable: true,
  })
  revokedAt!: Date | null;

  @CreateDateColumn({
    comment: 'Thời điểm tạo bản ghi RefreshSession.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;
}
