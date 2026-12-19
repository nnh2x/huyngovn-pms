import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { timestampColumnType } from '../column-types';

export type DemoTrialRequestStatus =
  | 'provisioning'
  | 'active'
  | 'failed'
  | 'expired'
  | 'revoked'
  | 'suspended'
  | 'cancelled';

export type DemoGenerationStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'ANALYZING_INDUSTRY'
  | 'GENERATING_BLUEPRINT'
  | 'VALIDATING_BLUEPRINT'
  | 'PROVISIONING_TENANT'
  | 'GENERATING_MASTER_DATA'
  | 'GENERATING_TRANSACTION_DATA'
  | 'VALIDATING_DATA'
  | 'READY'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED';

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

  @Column({
    comment: 'Trạng thái job khởi tạo dữ liệu demo.',
    name: 'generation_status',
    type: 'varchar',
    length: 40,
    default: 'READY',
  })
  generationStatus!: DemoGenerationStatus;

  @Column({
    comment: 'Tên công ty khách hàng dùng cho tenant demo.',
    name: 'company_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  companyName!: string | null;

  @Column({
    comment: 'Tên người yêu cầu demo.',
    name: 'customer_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  customerName!: string | null;

  @Column({
    comment: 'Mã ngành hàng được chọn cho lần sinh dữ liệu.',
    type: 'simple-json',
    nullable: true,
  })
  industries!: string[] | null;

  @Column({
    comment: 'Quy mô doanh nghiệp.',
    name: 'company_size',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  companySize!: string | null;

  @Column({
    comment: 'Khối lượng dữ liệu demo.',
    name: 'data_volume',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  dataVolume!: string | null;

  @Column({
    comment: 'Cấu hình khởi tạo, không chứa secret.',
    type: 'simple-json',
    nullable: true,
  })
  config!: Record<string, unknown> | null;

  @Column({
    comment: 'Blueprint đã kiểm tra.',
    type: 'simple-json',
    nullable: true,
  })
  blueprint!: Record<string, unknown> | null;

  @Column({
    comment: 'Tiến độ và coverage của job.',
    type: 'simple-json',
    nullable: true,
  })
  progress!: Record<string, unknown> | null;

  @Column({
    comment: 'Lỗi gần nhất nếu job thất bại.',
    name: 'generation_error',
    type: 'text',
    nullable: true,
  })
  generationError!: string | null;

  @Column({
    comment: 'Model AI đã dùng, hoặc fallback.',
    name: 'ai_model',
    type: 'varchar',
    length: 128,
    nullable: true,
  })
  aiModel!: string | null;

  @Column({
    comment: 'Seed để tái tạo kịch bản.',
    name: 'generation_seed',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  generationSeed!: string | null;

  @Column({
    comment: 'Khóa job để tránh chạy trùng.',
    name: 'generation_lock',
    type: timestampColumnType,
    nullable: true,
  })
  generationLock!: Date | null;

  @Column({
    comment: 'Thời điểm tenant demo được kích hoạt.',
    name: 'activated_at',
    type: timestampColumnType,
    nullable: true,
  })
  activatedAt!: Date | null;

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
