import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Isolated demo provisioning metadata for portfolio trial requests.
 * Existing rows stay READY so previously issued credentials keep working.
 */
export class DemoTrialProvisioning1732205400000 implements MigrationInterface {
  name = 'DemoTrialProvisioning1732205400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "demo_trial_requests"
        ADD COLUMN IF NOT EXISTS "generation_status" character varying(40) NOT NULL DEFAULT 'READY',
        ADD COLUMN IF NOT EXISTS "company_name" character varying(255),
        ADD COLUMN IF NOT EXISTS "customer_name" character varying(255),
        ADD COLUMN IF NOT EXISTS "industries" jsonb,
        ADD COLUMN IF NOT EXISTS "company_size" character varying(16),
        ADD COLUMN IF NOT EXISTS "data_volume" character varying(16),
        ADD COLUMN IF NOT EXISTS "config" jsonb,
        ADD COLUMN IF NOT EXISTS "blueprint" jsonb,
        ADD COLUMN IF NOT EXISTS "progress" jsonb,
        ADD COLUMN IF NOT EXISTS "generation_error" text,
        ADD COLUMN IF NOT EXISTS "ai_model" character varying(128),
        ADD COLUMN IF NOT EXISTS "generation_seed" character varying(64),
        ADD COLUMN IF NOT EXISTS "generation_lock" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "activated_at" TIMESTAMP WITH TIME ZONE
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_demo_trial_requests_generation"
      ON "demo_trial_requests" ("status", "generation_status")
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "demo_trial_requests"."generation_status" IS 'Trạng thái job khởi tạo dữ liệu demo (PENDING … READY/FAILED).';
      COMMENT ON COLUMN "demo_trial_requests"."company_name" IS 'Tên công ty khách hàng dùng cho tenant demo.';
      COMMENT ON COLUMN "demo_trial_requests"."customer_name" IS 'Tên người yêu cầu demo.';
      COMMENT ON COLUMN "demo_trial_requests"."industries" IS 'Mã ngành hàng được chọn cho lần sinh dữ liệu.';
      COMMENT ON COLUMN "demo_trial_requests"."company_size" IS 'Quy mô doanh nghiệp (small/medium/large/enterprise).';
      COMMENT ON COLUMN "demo_trial_requests"."data_volume" IS 'Khối lượng dữ liệu demo (light/standard/enterprise).';
      COMMENT ON COLUMN "demo_trial_requests"."config" IS 'Cấu hình khởi tạo (không chứa secret).';
      COMMENT ON COLUMN "demo_trial_requests"."blueprint" IS 'Blueprint đã kiểm tra, dùng để tái tạo dữ liệu.';
      COMMENT ON COLUMN "demo_trial_requests"."progress" IS 'Tiến độ, coverage và token usage của job.';
      COMMENT ON COLUMN "demo_trial_requests"."generation_error" IS 'Lỗi gần nhất nếu job thất bại.';
      COMMENT ON COLUMN "demo_trial_requests"."ai_model" IS 'Model AI đã dùng, hoặc fallback.';
      COMMENT ON COLUMN "demo_trial_requests"."generation_seed" IS 'Seed để tái tạo kịch bản.';
      COMMENT ON COLUMN "demo_trial_requests"."generation_lock" IS 'Khóa job để tránh chạy trùng.';
      COMMENT ON COLUMN "demo_trial_requests"."activated_at" IS 'Thời điểm tenant demo được kích hoạt.'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_demo_trial_requests_generation"`,
    );
    await queryRunner.query(`
      ALTER TABLE "demo_trial_requests"
        DROP COLUMN IF EXISTS "activated_at",
        DROP COLUMN IF EXISTS "generation_lock",
        DROP COLUMN IF EXISTS "generation_seed",
        DROP COLUMN IF EXISTS "ai_model",
        DROP COLUMN IF EXISTS "generation_error",
        DROP COLUMN IF EXISTS "progress",
        DROP COLUMN IF EXISTS "blueprint",
        DROP COLUMN IF EXISTS "config",
        DROP COLUMN IF EXISTS "data_volume",
        DROP COLUMN IF EXISTS "company_size",
        DROP COLUMN IF EXISTS "industries",
        DROP COLUMN IF EXISTS "customer_name",
        DROP COLUMN IF EXISTS "company_name",
        DROP COLUMN IF EXISTS "generation_status"
    `);
  }
}
