import { MigrationInterface, QueryRunner } from 'typeorm';

export class GoodsReturn1731993900000 implements MigrationInterface {
  name = 'GoodsReturn1731993900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "goods_returns" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "goods_receipt_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "supplier_response_status" character varying(16) NOT NULL DEFAULT 'pending',
        "reason" character varying(255),
        "credit_note_reference" character varying(64),
        "replacement_reference" character varying(64),
        "create_idempotency_key" character varying(128) NOT NULL,
        "submit_idempotency_key" character varying(128),
        "submitted_at" TIMESTAMP,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_goods_returns" PRIMARY KEY ("id"),
        CONSTRAINT "FK_goods_returns_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_goods_returns_grn" FOREIGN KEY ("goods_receipt_id")
          REFERENCES "goods_receipts"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_returns_doc_num"
        ON "goods_returns" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_returns_create_idem"
        ON "goods_returns" ("tenant_id", "create_idempotency_key")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_returns_submit_idem"
        ON "goods_returns" ("tenant_id", "submit_idempotency_key")
        WHERE "submit_idempotency_key" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "goods_return_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "goods_return_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "goods_receipt_line_id" uuid NOT NULL,
        "quantity_returned" numeric(18,4) NOT NULL,
        "line_reason" character varying(255),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_goods_return_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_goods_return_lines_return" FOREIGN KEY ("goods_return_id")
          REFERENCES "goods_returns"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_goods_return_lines_grn_line" FOREIGN KEY ("goods_receipt_line_id")
          REFERENCES "goods_receipt_lines"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_goods_return_lines_po_line" FOREIGN KEY ("purchase_order_line_id")
          REFERENCES "purchase_order_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_return_lines_unique"
        ON "goods_return_lines" ("goods_return_id", "purchase_order_line_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "goods_return_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "goods_return_id" uuid NOT NULL,
        "actor_role" character varying(16) NOT NULL,
        "actor_user_id" uuid NOT NULL,
        "event_type" character varying(32) NOT NULL,
        "message" character varying(512),
        "credit_note_reference" character varying(64),
        "idempotency_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_goods_return_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_goods_return_events_return" FOREIGN KEY ("goods_return_id")
          REFERENCES "goods_returns"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_return_events_idem"
        ON "goods_return_events" ("tenant_id", "idempotency_key")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "goods_return_events"`);
    await queryRunner.query(`DROP TABLE "goods_return_lines"`);
    await queryRunner.query(`DROP TABLE "goods_returns"`);
  }
}
