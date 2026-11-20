import { MigrationInterface, QueryRunner } from 'typeorm';

export class QuotationRevisionClarification1731993100000 implements MigrationInterface {
  name = 'QuotationRevisionClarification1731993100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD COLUMN IF NOT EXISTS "revision_number" integer NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_quotation_clarifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "buyer_tenant_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "author_role" character varying(16) NOT NULL,
        "author_user_id" uuid NOT NULL,
        "message" text NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_clarifications" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_supplier_quotation_clarification_role" CHECK (
          author_role IN ('buyer', 'supplier')
        ),
        CONSTRAINT "FK_supplier_quotation_clarifications_quote" FOREIGN KEY ("supplier_quotation_id")
          REFERENCES "supplier_quotations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_supplier_quotation_clarifications_quote"
        ON "supplier_quotation_clarifications" ("supplier_quotation_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_quotation_versions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "supplier_quotation_id" uuid NOT NULL,
        "version_number" integer NOT NULL,
        "currency" character varying(3) NOT NULL,
        "validity_date" date NOT NULL,
        "lead_time_days" integer,
        "total_amount" numeric(18,2) NOT NULL,
        "submitted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "submitted_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_versions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_quotation_versions_quote" FOREIGN KEY ("supplier_quotation_id")
          REFERENCES "supplier_quotations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_versions_unique"
        ON "supplier_quotation_versions" ("supplier_quotation_id", "version_number")
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_quotation_version_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "supplier_quotation_version_id" uuid NOT NULL,
        "sourcing_event_line_id" uuid NOT NULL,
        "quantity" numeric(18,4),
        "unit_price" numeric(18,2) NOT NULL,
        "tax_amount" numeric(18,2) NOT NULL,
        "line_total" numeric(18,2) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_version_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_quotation_version_lines_version" FOREIGN KEY ("supplier_quotation_version_id")
          REFERENCES "supplier_quotation_versions"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_version_lines_unique"
        ON "supplier_quotation_version_lines" ("supplier_quotation_version_id", "sourcing_event_line_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_version_lines"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_versions"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_clarifications"`,
    );
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations" DROP COLUMN IF EXISTS "revision_number"
    `);
  }
}
