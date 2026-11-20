import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseOrderApprovalIssue1731993700000 implements MigrationInterface {
  name = 'PurchaseOrderApprovalIssue1731993700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
      ADD COLUMN "approval_instance_id" uuid,
      ADD COLUMN "approval_status" character varying(24) NOT NULL DEFAULT 'none',
      ADD COLUMN "submit_idempotency_key" character varying(128),
      ADD COLUMN "issued_version_number" integer,
      ADD COLUMN "issued_at" TIMESTAMP,
      ADD COLUMN "supplier_confirmation_status" character varying(32) NOT NULL DEFAULT 'pending'
    `);

    await queryRunner.query(`
      ALTER TABLE "purchase_orders" DROP CONSTRAINT IF EXISTS "CHK_purchase_order_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
      ADD CONSTRAINT "CHK_purchase_order_status" CHECK (
        status IN ('draft', 'pending_approval', 'approved', 'issued', 'cancelled')
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_order_issued_versions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "version_number" integer NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "currency" character varying(3) NOT NULL,
        "total_amount" numeric(18,2) NOT NULL,
        "payment_terms" character varying(255),
        "issued_by_user_id" uuid NOT NULL,
        "issued_at" TIMESTAMP NOT NULL,
        "issue_idempotency_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_order_issued_versions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_issued_versions_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_issued_versions_po_ver"
        ON "purchase_order_issued_versions" ("purchase_order_id", "version_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_issued_versions_issue_idem"
        ON "purchase_order_issued_versions" ("tenant_id", "issue_idempotency_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_order_issued_version_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "issued_version_id" uuid NOT NULL,
        "line_number" integer NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "unit_price" numeric(18,2) NOT NULL,
        "tax_amount" numeric(18,2) NOT NULL DEFAULT '0',
        "line_total" numeric(18,2) NOT NULL,
        "quantity" numeric(18,4),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_order_issued_version_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_issued_version_lines_ver" FOREIGN KEY ("issued_version_id")
          REFERENCES "purchase_order_issued_versions"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_issued_version_lines_line_no"
        ON "purchase_order_issued_version_lines" ("issued_version_id", "line_number")
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_order_confirmation_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "actor_role" character varying(16) NOT NULL,
        "actor_user_id" uuid NOT NULL,
        "event_type" character varying(32) NOT NULL,
        "message" text,
        "proposed_delivery_date" date,
        "idempotency_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_confirmation_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_confirmation_events_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_po_confirmation_actor" CHECK (actor_role IN ('supplier', 'buyer')),
        CONSTRAINT "CHK_po_confirmation_event" CHECK (
          event_type IN (
            'acknowledge', 'reject', 'request_date_change', 'buyer_response'
          )
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_confirmation_events_idem"
        ON "purchase_order_confirmation_events" ("tenant_id", "idempotency_key")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_po_confirmation_events_po"
        ON "purchase_order_confirmation_events" ("purchase_order_id", "created_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "purchase_order_confirmation_events"`);
    await queryRunner.query(`DROP TABLE "purchase_order_issued_version_lines"`);
    await queryRunner.query(`DROP TABLE "purchase_order_issued_versions"`);
    await queryRunner.query(`
      ALTER TABLE "purchase_orders" DROP CONSTRAINT IF EXISTS "CHK_purchase_order_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
      ADD CONSTRAINT "CHK_purchase_order_status" CHECK (status IN ('draft'))
    `);
    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
      DROP COLUMN "supplier_confirmation_status",
      DROP COLUMN "issued_at",
      DROP COLUMN "issued_version_number",
      DROP COLUMN "submit_idempotency_key",
      DROP COLUMN "approval_status",
      DROP COLUMN "approval_instance_id"
    `);
  }
}
