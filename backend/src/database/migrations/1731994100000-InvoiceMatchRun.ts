import { MigrationInterface, QueryRunner } from 'typeorm';

export class InvoiceMatchRun1731994100000 implements MigrationInterface {
  name = 'InvoiceMatchRun1731994100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "invoice_match_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_invoice_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "status" character varying(16) NOT NULL,
        "idempotency_key" character varying(128) NOT NULL,
        "run_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_invoice_match_runs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_invoice_match_runs_invoice" FOREIGN KEY ("supplier_invoice_id")
          REFERENCES "supplier_invoices"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_invoice_match_runs_idem"
        ON "invoice_match_runs" ("tenant_id", "idempotency_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "invoice_match_run_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "invoice_match_run_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "po_quantity" numeric(18,4) NOT NULL,
        "po_unit_price" numeric(18,2) NOT NULL,
        "grn_quantity_accepted" numeric(18,4) NOT NULL DEFAULT 0,
        "invoice_quantity" numeric(18,4),
        "invoice_unit_price" numeric(18,2) NOT NULL,
        "quantity_match" boolean NOT NULL,
        "price_match" boolean NOT NULL,
        "exception_reason" character varying(255),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_invoice_match_run_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_invoice_match_run_lines_run" FOREIGN KEY ("invoice_match_run_id")
          REFERENCES "invoice_match_runs"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_invoice_match_run_lines_unique"
        ON "invoice_match_run_lines" ("invoice_match_run_id", "purchase_order_line_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "invoice_match_run_lines"`);
    await queryRunner.query(`DROP TABLE "invoice_match_runs"`);
  }
}
