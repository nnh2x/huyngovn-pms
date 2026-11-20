import { MigrationInterface, QueryRunner } from 'typeorm';

export class SupplierInvoice1731994000000 implements MigrationInterface {
  name = 'SupplierInvoice1731994000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "supplier_invoices" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "supplier_invoice_number" character varying(64) NOT NULL,
        "invoice_date" date NOT NULL,
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "subtotal_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "tax_total_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "total_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "create_idempotency_key" character varying(128) NOT NULL,
        "submit_idempotency_key" character varying(128),
        "stored_document_id" uuid,
        "submitted_at" TIMESTAMP,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_invoices" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_invoices_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_invoices_supplier_num"
        ON "supplier_invoices" ("supplier_tenant_id", "supplier_invoice_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_invoices_create_idem"
        ON "supplier_invoices" ("tenant_id", "create_idempotency_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_invoice_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_invoice_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "line_number" integer NOT NULL,
        "quantity" numeric(18,4),
        "unit_price" numeric(18,2) NOT NULL,
        "tax_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "line_total" numeric(18,2) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_invoice_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_invoice_lines_invoice" FOREIGN KEY ("supplier_invoice_id")
          REFERENCES "supplier_invoices"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_supplier_invoice_lines_po_line" FOREIGN KEY ("purchase_order_line_id")
          REFERENCES "purchase_order_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_invoice_lines_num"
        ON "supplier_invoice_lines" ("supplier_invoice_id", "line_number")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "supplier_invoice_lines"`);
    await queryRunner.query(`DROP TABLE "supplier_invoices"`);
  }
}
