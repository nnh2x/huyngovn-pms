import { MigrationInterface, QueryRunner } from 'typeorm';

export class UnifySupplierProfiles1731994900000 implements MigrationInterface {
  name = 'UnifySupplierProfiles1731994900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_profiles"
        ALTER COLUMN "tenant_id" DROP NOT NULL,
        ADD COLUMN "buyer_tenant_id" uuid,
        ADD COLUMN "contact_name" character varying(255),
        ADD COLUMN "contact_email" character varying(320),
        ADD COLUMN "contact_phone" character varying(32),
        ADD COLUMN "bank_name" character varying(128),
        ADD COLUMN "bank_account_number" character varying(64),
        ADD COLUMN "bank_account_name" character varying(255)
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_profiles"."buyer_tenant_id" IS 'Tenant buyer sở hữu bản ghi NCC do buyer nhập.';
      COMMENT ON COLUMN "supplier_profiles"."contact_name" IS 'Tên người liên hệ do buyer cung cấp.';
      COMMENT ON COLUMN "supplier_profiles"."contact_email" IS 'Email liên hệ do buyer cung cấp.';
      COMMENT ON COLUMN "supplier_profiles"."contact_phone" IS 'Số điện thoại liên hệ do buyer cung cấp.';
      COMMENT ON COLUMN "supplier_profiles"."bank_name" IS 'Tên ngân hàng do buyer cung cấp.';
      COMMENT ON COLUMN "supplier_profiles"."bank_account_number" IS 'Số tài khoản ngân hàng do buyer cung cấp.';
      COMMENT ON COLUMN "supplier_profiles"."bank_account_name" IS 'Tên chủ tài khoản do buyer cung cấp.'
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_profiles"
        ADD CONSTRAINT "FK_supplier_profiles_buyer_tenant" FOREIGN KEY ("buyer_tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
    `);
    await queryRunner.query(`
      INSERT INTO "supplier_profiles" (
        "id", "buyer_tenant_id", "legal_name", "tax_id", "legal_address",
        "contact_name", "contact_email", "contact_phone", "bank_name",
        "bank_account_number", "bank_account_name", "status",
        "created_at", "updated_at"
      )
      SELECT "id", "buyer_tenant_id", "legal_name", "tax_id", "legal_address",
        "contact_name", "contact_email", "contact_phone", "bank_name",
        "bank_account_number", "bank_account_name", 'draft',
        "created_at", "updated_at"
      FROM "buyer_supplier_directory_entries"
    `);
    await queryRunner.query(`
      CREATE TABLE "supplier_profile_categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "profile_id" uuid NOT NULL,
        "category_id" uuid NOT NULL,
        CONSTRAINT "PK_supplier_profile_categories" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_profile_categories_profile" FOREIGN KEY ("profile_id")
          REFERENCES "supplier_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_supplier_profile_categories_category" FOREIGN KEY ("category_id")
          REFERENCES "item_categories"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_profile_categories"."id" IS 'Định danh duy nhất của dòng danh mục NCC.';
      COMMENT ON COLUMN "supplier_profile_categories"."profile_id" IS 'Hồ sơ NCC gắn với danh mục hàng hóa.';
      COMMENT ON COLUMN "supplier_profile_categories"."category_id" IS 'Danh mục hàng hóa của tenant buyer.'
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_profile_categories_profile_category"
        ON "supplier_profile_categories" ("profile_id", "category_id")
    `);
    await queryRunner.query(`
      INSERT INTO "supplier_profile_categories" ("profile_id", "category_id")
      SELECT p."id", category.value::uuid
      FROM "buyer_supplier_directory_entries" p,
        LATERAL jsonb_array_elements_text(p."categories") AS category(value)
    `);
    await queryRunner.query(`DROP TABLE "buyer_supplier_directory_entries"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_profiles_buyer_tax"
        ON "supplier_profiles" ("buyer_tenant_id", "tax_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "buyer_supplier_directory_entries" (
        "id" uuid NOT NULL,
        "buyer_tenant_id" uuid NOT NULL,
        "legal_name" character varying(255) NOT NULL,
        "tax_id" character varying(64) NOT NULL,
        "legal_address" character varying(512) NOT NULL,
        "contact_name" character varying(255) NOT NULL,
        "contact_email" character varying(320) NOT NULL,
        "contact_phone" character varying(32) NOT NULL,
        "bank_name" character varying(128),
        "bank_account_number" character varying(64),
        "bank_account_name" character varying(255),
        "categories" jsonb NOT NULL DEFAULT '[]',
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_buyer_supplier_directory_entries" PRIMARY KEY ("id"),
        CONSTRAINT "FK_buyer_supplier_directory_buyer" FOREIGN KEY ("buyer_tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_buyer_supplier_directory_status" CHECK ("status" = 'draft')
      )
    `);
    await queryRunner.query(`
      INSERT INTO "buyer_supplier_directory_entries" (
        "id", "buyer_tenant_id", "legal_name", "tax_id", "legal_address",
        "contact_name", "contact_email", "contact_phone", "bank_name",
        "bank_account_number", "bank_account_name", "categories", "status",
        "created_at", "updated_at"
      )
      SELECT p."id", p."buyer_tenant_id", p."legal_name", p."tax_id", p."legal_address",
        p."contact_name", p."contact_email", p."contact_phone", p."bank_name",
        p."bank_account_number", p."bank_account_name",
        COALESCE(jsonb_agg(spc."category_id") FILTER (WHERE spc."category_id" IS NOT NULL), '[]'::jsonb),
        'draft', p."created_at", p."updated_at"
      FROM "supplier_profiles" p
      LEFT JOIN "supplier_profile_categories" spc ON spc."profile_id" = p."id"
      WHERE p."buyer_tenant_id" IS NOT NULL
      GROUP BY p."id"
    `);
    await queryRunner.query(`DROP INDEX "IDX_supplier_profiles_buyer_tax"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_buyer_supplier_directory_tax" ON "buyer_supplier_directory_entries" ("buyer_tenant_id", "tax_id")`,
    );
    await queryRunner.query(
      `DELETE FROM "supplier_profiles" WHERE "buyer_tenant_id" IS NOT NULL`,
    );
    await queryRunner.query(`DROP TABLE "supplier_profile_categories"`);
    await queryRunner.query(`
      ALTER TABLE "supplier_profiles"
        DROP CONSTRAINT "FK_supplier_profiles_buyer_tenant",
        DROP COLUMN "buyer_tenant_id",
        DROP COLUMN "contact_name",
        DROP COLUMN "contact_email",
        DROP COLUMN "contact_phone",
        DROP COLUMN "bank_name",
        DROP COLUMN "bank_account_number",
        DROP COLUMN "bank_account_name",
        ALTER COLUMN "tenant_id" SET NOT NULL
    `);
  }
}
