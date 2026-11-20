import { MigrationInterface, QueryRunner } from 'typeorm';

export class SourcingEvent1731992800000 implements MigrationInterface {
  name = 'SourcingEvent1731992800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "sourcing_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "event_type" character varying(8) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "title" character varying(255) NOT NULL,
        "response_deadline" TIMESTAMP WITH TIME ZONE NOT NULL,
        "sourcing_criteria" text,
        "evaluation_criteria" text,
        "idempotency_key" character varying(128) NOT NULL,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_events" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_sourcing_event_type" CHECK (event_type IN ('rfq', 'rfp')),
        CONSTRAINT "CHK_sourcing_event_status" CHECK (status IN ('draft', 'cancelled'))
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_events_tenant_document"
        ON "sourcing_events" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_events_tenant_idempotency"
        ON "sourcing_events" ("tenant_id", "idempotency_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "sourcing_event_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "purchase_requisition_id" uuid NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_event_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sourcing_event_lines_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sourcing_event_lines_pr" FOREIGN KEY ("purchase_requisition_id")
          REFERENCES "purchase_requisitions"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_sourcing_event_lines_pr_line" FOREIGN KEY ("purchase_requisition_line_id")
          REFERENCES "purchase_requisition_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_event_lines_unique"
        ON "sourcing_event_lines" ("sourcing_event_id", "purchase_requisition_line_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "sourcing_event_attachments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "stored_document_id" uuid NOT NULL,
        "label" character varying(128),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_sourcing_event_attachments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sourcing_event_attachments_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_sourcing_event_attachments_doc" FOREIGN KEY ("stored_document_id")
          REFERENCES "stored_documents"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_sourcing_event_attachments_unique"
        ON "sourcing_event_attachments" ("sourcing_event_id", "stored_document_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "sourcing_event_attachments"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "sourcing_event_lines"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sourcing_events"`);
  }
}
