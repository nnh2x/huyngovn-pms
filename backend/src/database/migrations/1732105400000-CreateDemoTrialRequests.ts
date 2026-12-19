import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Portfolio “Request demo access”: track trial requests that provision
 * Admin (buyer) + NCC (supplier) demo accounts and email credentials.
 */
export class CreateDemoTrialRequests1732105400000 implements MigrationInterface {
  name = 'CreateDemoTrialRequests1732105400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "demo_trial_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "owner_email" character varying(320) NOT NULL,
        "owner_email_hash" character varying(64) NOT NULL,
        "locale" character varying(8) NOT NULL DEFAULT 'en',
        "source" character varying(64) NOT NULL DEFAULT 'portfolio',
        "project" character varying(32) NOT NULL DEFAULT 'PMS',
        "request_ip" character varying(45),
        "admin_user_id" uuid NOT NULL,
        "supplier_user_id" uuid NOT NULL,
        "admin_login_email" character varying(320) NOT NULL,
        "supplier_login_email" character varying(320) NOT NULL,
        "buyer_tenant_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "last_sent_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_demo_trial_requests" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_demo_trial_requests_owner_email"
      ON "demo_trial_requests" ("owner_email")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_demo_trial_requests_owner_email_hash"
      ON "demo_trial_requests" ("owner_email_hash")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_demo_trial_requests_created_at"
      ON "demo_trial_requests" ("created_at")
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "demo_trial_requests"."owner_email" IS 'Email người yêu cầu (đã chuẩn hoá chữ thường).';
      COMMENT ON COLUMN "demo_trial_requests"."owner_email_hash" IS 'SHA-256 của owner email — dùng cho log, không lộ PII thô.';
      COMMENT ON COLUMN "demo_trial_requests"."locale" IS 'Ngôn ngữ email (vi | en).';
      COMMENT ON COLUMN "demo_trial_requests"."source" IS 'Nguồn request (portfolio, …).';
      COMMENT ON COLUMN "demo_trial_requests"."project" IS 'Mã dự án (PMS).';
      COMMENT ON COLUMN "demo_trial_requests"."request_ip" IS 'IP client lúc request (nếu có).';
      COMMENT ON COLUMN "demo_trial_requests"."admin_user_id" IS 'User buyer/admin demo được cấp.';
      COMMENT ON COLUMN "demo_trial_requests"."supplier_user_id" IS 'User supplier/NCC demo được cấp.';
      COMMENT ON COLUMN "demo_trial_requests"."admin_login_email" IS 'Email đăng nhập Admin (username).';
      COMMENT ON COLUMN "demo_trial_requests"."supplier_login_email" IS 'Email đăng nhập NCC (username).';
      COMMENT ON COLUMN "demo_trial_requests"."buyer_tenant_id" IS 'Tenant buyer mà demo accounts gắn vào.';
      COMMENT ON COLUMN "demo_trial_requests"."supplier_tenant_id" IS 'Tenant supplier của tài khoản NCC demo.';
      COMMENT ON COLUMN "demo_trial_requests"."expires_at" IS 'Thời điểm hết hạn bộ tài khoản demo.';
      COMMENT ON COLUMN "demo_trial_requests"."last_sent_at" IS 'Lần gửi mail credentials gần nhất.';
      COMMENT ON COLUMN "demo_trial_requests"."status" IS 'Trạng thái bộ tài khoản demo.'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "demo_trial_requests"`);
  }
}
