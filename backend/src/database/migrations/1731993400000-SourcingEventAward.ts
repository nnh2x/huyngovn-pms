import { MigrationInterface, QueryRunner } from 'typeorm';

export class SourcingEventAward1731993400000 implements MigrationInterface {
  name = 'SourcingEventAward1731993400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "sourcing_event_awards" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "total_awarded_amount" numeric(18,2) NOT NULL DEFAULT '0',
        "approve_idempotency_key" character varying(128),
        "approved_at" TIMESTAMP,
        "approved_by_user_id" uuid,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_event_awards" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_sourcing_event_award_status" CHECK (
          status IN ('draft', 'approved')
        ),
        CONSTRAINT "FK_sourcing_event_awards_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_event_awards_event"
        ON "sourcing_event_awards" ("sourcing_event_id")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_event_awards_tenant_doc"
        ON "sourcing_event_awards" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_event_awards_approve_idem"
        ON "sourcing_event_awards" ("tenant_id", "approve_idempotency_key")
        WHERE approve_idempotency_key IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "sourcing_event_award_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "award_id" uuid NOT NULL,
        "sourcing_event_line_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "supplier_quotation_line_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "awarded_amount" numeric(18,2) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_event_award_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sourcing_event_award_lines_award" FOREIGN KEY ("award_id")
          REFERENCES "sourcing_event_awards"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sourcing_event_award_lines_event_line" FOREIGN KEY ("sourcing_event_line_id")
          REFERENCES "sourcing_event_lines"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_sourcing_event_award_lines_quote" FOREIGN KEY ("supplier_quotation_id")
          REFERENCES "supplier_quotations"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_sourcing_event_award_lines_quote_line" FOREIGN KEY ("supplier_quotation_line_id")
          REFERENCES "supplier_quotation_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_event_award_lines_unique"
        ON "sourcing_event_award_lines" (
          "award_id",
          "sourcing_event_line_id",
          "supplier_quotation_line_id"
        )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "sourcing_event_award_lines"`);
    await queryRunner.query(`DROP TABLE "sourcing_event_awards"`);
  }
}
