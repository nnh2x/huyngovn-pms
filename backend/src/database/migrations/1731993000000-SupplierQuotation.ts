import { MigrationInterface, QueryRunner } from 'typeorm';

export class SupplierQuotation1731993000000 implements MigrationInterface {
  name = 'SupplierQuotation1731993000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "supplier_quotations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "buyer_tenant_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "sourcing_event_supplier_invitation_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "validity_date" date NOT NULL,
        "lead_time_days" integer,
        "total_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "submit_idempotency_key" character varying(128),
        "submitted_at" TIMESTAMP WITH TIME ZONE,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotations" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_supplier_quotation_status" CHECK (
          status IN ('draft', 'submitted', 'withdrawn')
        ),
        CONSTRAINT "FK_supplier_quotation_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_supplier_quotation_invitation" FOREIGN KEY ("sourcing_event_supplier_invitation_id")
          REFERENCES "sourcing_event_supplier_invitations"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_doc"
        ON "supplier_quotations" ("buyer_tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_invitation"
        ON "supplier_quotations" ("sourcing_event_supplier_invitation_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_quotation_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "sourcing_event_line_id" uuid NOT NULL,
        "quantity" numeric(18,4),
        "unit_price" numeric(18,2) NOT NULL,
        "tax_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "line_total" numeric(18,2) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_quotation_lines_quote" FOREIGN KEY ("supplier_quotation_id")
          REFERENCES "supplier_quotations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_supplier_quotation_lines_sel" FOREIGN KEY ("sourcing_event_line_id")
          REFERENCES "sourcing_event_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_lines_unique"
        ON "supplier_quotation_lines" ("supplier_quotation_id", "sourcing_event_line_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "supplier_quotation_attachments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "stored_document_id" uuid NOT NULL,
        "label" character varying(128),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_supplier_quotation_attachments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_supplier_quotation_attachments_quote" FOREIGN KEY ("supplier_quotation_id")
          REFERENCES "supplier_quotations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_supplier_quotation_attachments_doc" FOREIGN KEY ("stored_document_id")
          REFERENCES "stored_documents"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_supplier_quotation_attachments_unique"
        ON "supplier_quotation_attachments" ("supplier_quotation_id", "stored_document_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "supplier_quotation_attachments"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "supplier_quotation_lines"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "supplier_quotations"`);
  }
}
