import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Per-user preferences store (table appearance and future UI
 * preferences), keyed by (user, key) so choices follow the account
 * across devices while tenant context is stamped from the JWT.
 */
export class CreateUserPreferences1732004000000 implements MigrationInterface {
  name = 'CreateUserPreferences1732004000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "user_preferences" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid,
        "user_id" uuid NOT NULL,
        "key" character varying(128) NOT NULL,
        "value" text NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_preferences" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_user_preferences_user_key"
      ON "user_preferences" ("user_id", "key")
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "user_preferences"."tenant_id" IS 'Tenant của người dùng tại thời điểm lưu (lấy từ JWT, không nhận từ client).';
      COMMENT ON COLUMN "user_preferences"."user_id" IS 'Người dùng sở hữu tùy chọn này (lấy từ JWT).';
      COMMENT ON COLUMN "user_preferences"."key" IS 'Khóa tùy chọn (VD: tableAppearance).';
      COMMENT ON COLUMN "user_preferences"."value" IS 'Giá trị tùy chọn dạng JSON.';
      COMMENT ON COLUMN "user_preferences"."version" IS 'Phiên bản cấu hình, tăng mỗi lần cập nhật.';
      COMMENT ON COLUMN "user_preferences"."created_at" IS 'Thời điểm tạo tùy chọn.';
      COMMENT ON COLUMN "user_preferences"."updated_at" IS 'Thời điểm cập nhật tùy chọn gần nhất.'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "user_preferences"`);
  }
}
