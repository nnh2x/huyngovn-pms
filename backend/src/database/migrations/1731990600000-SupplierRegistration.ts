import { MigrationInterface, QueryRunner } from 'typeorm';

export class SupplierRegistration1731990600000 implements MigrationInterface {
  name = 'SupplierRegistration1731990600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "supplier_profiles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "legal_name" character varying(255) NOT NULL,
        "tax_id" character varying(64) NOT NULL,
        "legal_address" character varying(512) NOT NULL,
        "status" character varying(32) NOT NULL DEFAULT 'draft',
        "rejection_reason" character varying(512),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_profiles_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_supplier_status" CHECK (status IN ('draft', 'pending_review', 'approved', 'rejected'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_supplier_profiles_tenant_tax" ON "supplier_profiles" ("tenant_id", "tax_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "supplier_contacts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "profile_id" uuid NOT NULL,
        "name" character varying(255) NOT NULL,
        "email" character varying(320) NOT NULL,
        "phone" character varying(32),
        "is_primary" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_contacts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_contacts_profile" FOREIGN KEY ("profile_id")
          REFERENCES "supplier_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_bank_accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "profile_id" uuid NOT NULL,
        "bank_name" character varying(128) NOT NULL,
        "account_number" character varying(64) NOT NULL,
        "account_name" character varying(255) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_bank_accounts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_bank_profile" FOREIGN KEY ("profile_id")
          REFERENCES "supplier_profiles"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_supplier_bank_profile_acct" ON "supplier_bank_accounts" ("profile_id", "account_number")`,
    );

    await queryRunner.query(`
      CREATE TABLE "supplier_document_links" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "profile_id" uuid NOT NULL,
        "document_id" uuid NOT NULL,
        "doc_type" character varying(64) NOT NULL DEFAULT 'supporting',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_document_links" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_doc_profile" FOREIGN KEY ("profile_id")
          REFERENCES "supplier_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_supplier_doc_document" FOREIGN KEY ("document_id")
          REFERENCES "stored_documents"("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "supplier_document_links"`);
    await queryRunner.query(`DROP TABLE "supplier_bank_accounts"`);
    await queryRunner.query(`DROP TABLE "supplier_contacts"`);
    await queryRunner.query(`DROP TABLE "supplier_profiles"`);
  }
}
