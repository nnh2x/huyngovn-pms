import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type DemoTrialRequestStatus = 'active' | 'expired' | 'revoked';

@Entity({ name: 'demo_trial_requests' })
export class DemoTrialRequest {
  @PrimaryGeneratedColumn('uuid', {
    comment: 'Định danh yêu cầu cấp tài khoản demo portfolio.',
  })
  id!: string;

  @Index('IDX_demo_trial_requests_owner_email')
  @Column({
    comment: 'Email người yêu cầu (đã chuẩn hoá chữ thường).',
    name: 'owner_email',
    type: 'varchar',
    length: 320,
  })
  ownerEmail!: string;

  @Column({
    comment: 'SHA-256 của owner email — dùng cho log, không lộ PII thô.',
    name: 'owner_email_hash',
    type: 'varchar',
    length: 64,
  })
  ownerEmailHash!: string;

  @Column({
    comment: 'Ngôn ngữ email (vi | en).',
    type: 'varchar',
    length: 8,
    default: 'en',
  })
  locale!: string;

  @Column({
    comment: 'Nguồn request (portfolio, …).',
    type: 'varchar',
    length: 64,
    default: 'portfolio',
  })
  source!: string;

  @Column({
    comment: 'Mã dự án (PMS).',
    type: 'varchar',
    length: 32,
    default: 'PMS',
  })
  project!: string;

  @Column({
    comment: 'IP client lúc request (nếu có).',
    name: 'request_ip',
    type: 'varchar',
    length: 45,
    nullable: true,
  })
  requestIp!: string | null;

  @Column({
    comment: 'User buyer/admin demo được cấp.',
    name: 'admin_user_id',
    type: 'uuid',
  })
  adminUserId!: string;

  @Column({
    comment: 'User supplier/NCC demo được cấp.',
    name: 'supplier_user_id',
    type: 'uuid',
  })
  supplierUserId!: string;

  @Column({
    comment: 'Email đăng nhập Admin (username).',
    name: 'admin_login_email',
    type: 'varchar',
    length: 320,
  })
  adminLoginEmail!: string;

  @Column({
    comment: 'Email đăng nhập NCC (username).',
    name: 'supplier_login_email',
    type: 'varchar',
    length: 320,
  })
  supplierLoginEmail!: string;

  @Column({
    comment: 'Tenant buyer chứa demo accounts gắn vào.',
    name: 'buyer_tenant_id',
    type: 'uuid',
  })
  buyerTenantId!: string;

  @Column({
    comment: 'Tenant supplier của tài khoản NCC demo.',
    name: 'supplier_tenant_id',
    type: 'uuid',
  })
  supplierTenantId!: string;

  @Column({
    comment: 'Thời điểm hết hạn bộ tài khoản demo.',
    name: 'expires_at',
    type: timestampColumnType,
  })
  expiresAt!: Date;

  @Column({
    comment: 'Lần gửi mail credentials gần nhất.',
    name: 'last_sent_at',
    type: timestampColumnType,
  })
  lastSentAt!: Date;

  @Column({
    comment: 'Trạng thái bộ tài khoản demo.',
    type: 'varchar',
    length: 16,
    default: 'active',
  })
  status!: DemoTrialRequestStatus;

  @CreateDateColumn({
    comment: 'Thời điểm tạo request.',
    name: 'created_at',
    type: timestampColumnType,
  })
  createdAt!: Date;

  @UpdateDateColumn({
    comment: 'Thời điểm cập nhật request gần nhất.',
    name: 'updated_at',
    type: timestampColumnType,
  })
  updatedAt!: Date;
}
