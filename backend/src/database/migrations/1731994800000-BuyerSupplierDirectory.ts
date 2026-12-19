import { MigrationInterface, QueryRunner } from 'typeorm';

export class BuyerSupplierDirectory1731994800000 implements MigrationInterface {
  name = 'BuyerSupplierDirectory1731994800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "buyer_supplier_directory_entries" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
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
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_buyer_supplier_directory_tax" ON "buyer_supplier_directory_entries" ("buyer_tenant_id", "tax_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "buyer_supplier_directory_entries"');
  }
}
