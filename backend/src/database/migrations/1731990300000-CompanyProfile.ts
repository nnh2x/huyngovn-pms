import { MigrationInterface, QueryRunner } from 'typeorm';

export class CompanyProfile1731990300000 implements MigrationInterface {
  name = 'CompanyProfile1731990300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "company_profiles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "legal_name" character varying(255) NOT NULL,
        "tax_id" character varying(64) NOT NULL,
        "legal_address_line1" character varying(255) NOT NULL,
        "legal_address_line2" character varying(255),
        "legal_city" character varying(128) NOT NULL,
        "legal_country" character varying(2) NOT NULL DEFAULT 'VN',
        "locale" character varying(16) NOT NULL DEFAULT 'vi-VN',
        "logo_document_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_company_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "FK_company_profiles_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_company_profiles_tenant" ON "company_profiles" ("tenant_id") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "company_bank_accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "profile_id" uuid NOT NULL,
        "bank_name" character varying(128) NOT NULL,
        "account_number" character varying(64) NOT NULL,
        "account_name" character varying(255) NOT NULL,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "is_primary" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_company_bank_accounts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_company_bank_accounts_profile" FOREIGN KEY ("profile_id")
          REFERENCES "company_profiles"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_company_bank_profile_account" ON "company_bank_accounts" ("profile_id", "account_number") WHERE "deleted_at" IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "company_bank_accounts"`);
    await queryRunner.query(`DROP TABLE "company_profiles"`);
  }
}
