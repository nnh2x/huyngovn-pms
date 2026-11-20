import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseOrderFromAward1731993500000 implements MigrationInterface {
  name = 'PurchaseOrderFromAward1731993500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "purchase_order_generations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "award_id" uuid NOT NULL,
        "idempotency_key" character varying(128) NOT NULL,
        "delivery_location_id" uuid,
        "payment_terms" character varying(255),
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_order_generations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_gen_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_po_gen_award" FOREIGN KEY ("award_id")
          REFERENCES "sourcing_event_awards"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_gen_idempotency"
        ON "purchase_order_generations" ("tenant_id", "idempotency_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_orders" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "supplier_tenant_id" uuid NOT NULL,
        "purchase_order_generation_id" uuid NOT NULL,
        "sourcing_event_id" uuid NOT NULL,
        "award_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "currency" character varying(3) NOT NULL DEFAULT 'VND',
        "total_amount" numeric(18,2) NOT NULL DEFAULT '0',
        "delivery_location_id" uuid,
        "payment_terms" character varying(255),
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_orders" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_purchase_order_status" CHECK (status IN ('draft')),
        CONSTRAINT "FK_purchase_orders_generation" FOREIGN KEY ("purchase_order_generation_id")
          REFERENCES "purchase_order_generations"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_purchase_orders_event" FOREIGN KEY ("sourcing_event_id")
          REFERENCES "sourcing_events"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_purchase_orders_tenant_doc"
        ON "purchase_orders" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_purchase_orders_event"
        ON "purchase_orders" ("sourcing_event_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_order_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "line_number" integer NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "sourcing_event_line_id" uuid NOT NULL,
        "sourcing_event_award_line_id" uuid NOT NULL,
        "supplier_quotation_id" uuid NOT NULL,
        "supplier_quotation_line_id" uuid NOT NULL,
        "unit_price" numeric(18,2) NOT NULL,
        "tax_amount" numeric(18,2) NOT NULL DEFAULT '0',
        "line_total" numeric(18,2) NOT NULL,
        "quantity" numeric(18,4),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_order_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_purchase_order_lines_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_purchase_order_lines_award_line" FOREIGN KEY ("sourcing_event_award_line_id")
          REFERENCES "sourcing_event_award_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_purchase_order_lines_award_line"
        ON "purchase_order_lines" ("sourcing_event_award_line_id")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_purchase_order_lines_po_line_number"
        ON "purchase_order_lines" ("purchase_order_id", "line_number")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "purchase_order_lines"`);
    await queryRunner.query(`DROP TABLE "purchase_orders"`);
    await queryRunner.query(`DROP TABLE "purchase_order_generations"`);
  }
}
