import { MigrationInterface, QueryRunner } from 'typeorm';

export class PoAmendmentRequest1731994300000 implements MigrationInterface {
  name = 'PoAmendmentRequest1731994300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "po_amendment_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "amendment_number" integer NOT NULL,
        "status" character varying(24) NOT NULL DEFAULT 'draft',
        "reason" character varying(512) NOT NULL,
        "payment_terms" character varying(255),
        "baseline_total_amount" numeric(18,2) NOT NULL,
        "proposed_total_amount" numeric(18,2) NOT NULL,
        "approval_instance_id" uuid,
        "approval_status" character varying(24) NOT NULL DEFAULT 'none',
        "supplier_status" character varying(24) NOT NULL DEFAULT 'none',
        "submit_idempotency_key" character varying(128),
        "apply_idempotency_key" character varying(128),
        "applied_at" TIMESTAMP,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_amendment_requests" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_amendment_requests_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_amendment_po_num"
        ON "po_amendment_requests" ("purchase_order_id", "amendment_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_amendment_submit_idem"
        ON "po_amendment_requests" ("tenant_id", "submit_idempotency_key")
        WHERE "submit_idempotency_key" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_amendment_apply_idem"
        ON "po_amendment_requests" ("tenant_id", "apply_idempotency_key")
        WHERE "apply_idempotency_key" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "po_amendment_request_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "po_amendment_request_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "baseline_quantity" numeric(18,4) NOT NULL,
        "baseline_unit_price" numeric(18,2) NOT NULL,
        "baseline_line_total" numeric(18,2) NOT NULL,
        "proposed_quantity" numeric(18,4) NOT NULL,
        "proposed_unit_price" numeric(18,2) NOT NULL,
        "proposed_line_total" numeric(18,2) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_amendment_request_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_amendment_lines_request" FOREIGN KEY ("po_amendment_request_id")
          REFERENCES "po_amendment_requests"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_po_amendment_lines_po_line" FOREIGN KEY ("purchase_order_line_id")
          REFERENCES "purchase_order_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_amendment_line_po_line"
        ON "po_amendment_request_lines" ("po_amendment_request_id", "purchase_order_line_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "po_amendment_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "po_amendment_request_id" uuid NOT NULL,
        "event_type" character varying(32) NOT NULL,
        "actor_user_id" uuid NOT NULL,
        "idempotency_key" character varying(128) NOT NULL,
        "note" character varying(512),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_amendment_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_amendment_events_request" FOREIGN KEY ("po_amendment_request_id")
          REFERENCES "po_amendment_requests"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_amendment_events_idem"
        ON "po_amendment_events" ("idempotency_key")
    `);

    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
        ADD COLUMN "cancelled_at" TIMESTAMP,
        ADD COLUMN "cancellation_reason" character varying(512),
        ADD COLUMN "cancel_idempotency_key" character varying(128)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_purchase_orders_cancel_idem"
        ON "purchase_orders" ("tenant_id", "cancel_idempotency_key")
        WHERE "cancel_idempotency_key" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_purchase_orders_cancel_idem"`);
    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
        DROP COLUMN "cancel_idempotency_key",
        DROP COLUMN "cancellation_reason",
        DROP COLUMN "cancelled_at"
    `);
    await queryRunner.query(`DROP TABLE "po_amendment_events"`);
    await queryRunner.query(`DROP TABLE "po_amendment_request_lines"`);
    await queryRunner.query(`DROP TABLE "po_amendment_requests"`);
  }
}
