import { MigrationInterface, QueryRunner } from 'typeorm';

export class PoDeliveryAndGrn1731993800000 implements MigrationInterface {
  name = 'PoDeliveryAndGrn1731993800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "po_delivery_shipments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "shipment_number" integer NOT NULL,
        "status" character varying(24) NOT NULL DEFAULT 'planned',
        "carrier" character varying(128),
        "waybill_number" character varying(64),
        "tracking_status" character varying(24) NOT NULL DEFAULT 'not_started',
        "tracking_reference" character varying(128),
        "planned_ship_date" date,
        "idempotency_key" character varying(128) NOT NULL,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_delivery_shipments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_delivery_shipments_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_delivery_shipments_po_num"
        ON "po_delivery_shipments" ("purchase_order_id", "shipment_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_delivery_shipments_idem"
        ON "po_delivery_shipments" ("tenant_id", "idempotency_key")
    `);

    await queryRunner.query(`
      CREATE TABLE "po_delivery_shipment_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "shipment_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "quantity" numeric(18,4) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_delivery_shipment_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_delivery_shipment_lines_shipment" FOREIGN KEY ("shipment_id")
          REFERENCES "po_delivery_shipments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_po_delivery_shipment_lines_po_line" FOREIGN KEY ("purchase_order_line_id")
          REFERENCES "purchase_order_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_delivery_shipment_lines_unique"
        ON "po_delivery_shipment_lines" ("shipment_id", "purchase_order_line_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "goods_receipts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_id" uuid NOT NULL,
        "delivery_shipment_id" uuid,
        "delivery_location_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "create_idempotency_key" character varying(128) NOT NULL,
        "post_idempotency_key" character varying(128),
        "posted_at" TIMESTAMP,
        "posted_by_user_id" uuid,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_goods_receipts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_goods_receipts_po" FOREIGN KEY ("purchase_order_id")
          REFERENCES "purchase_orders"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_goods_receipts_shipment" FOREIGN KEY ("delivery_shipment_id")
          REFERENCES "po_delivery_shipments"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_goods_receipts_location" FOREIGN KEY ("delivery_location_id")
          REFERENCES "delivery_locations"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_receipts_doc_num"
        ON "goods_receipts" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_receipts_create_idem"
        ON "goods_receipts" ("tenant_id", "create_idempotency_key")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_receipts_post_idem"
        ON "goods_receipts" ("tenant_id", "post_idempotency_key")
        WHERE "post_idempotency_key" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "goods_receipt_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "goods_receipt_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "quantity_accepted" numeric(18,4) NOT NULL DEFAULT 0,
        "quantity_rejected" numeric(18,4) NOT NULL DEFAULT 0,
        "rejection_reason" character varying(255),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_goods_receipt_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_goods_receipt_lines_grn" FOREIGN KEY ("goods_receipt_id")
          REFERENCES "goods_receipts"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_goods_receipt_lines_po_line" FOREIGN KEY ("purchase_order_line_id")
          REFERENCES "purchase_order_lines"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_goods_receipt_lines_unique"
        ON "goods_receipt_lines" ("goods_receipt_id", "purchase_order_line_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "goods_receipt_lines"`);
    await queryRunner.query(`DROP TABLE "goods_receipts"`);
    await queryRunner.query(`DROP TABLE "po_delivery_shipment_lines"`);
    await queryRunner.query(`DROP TABLE "po_delivery_shipments"`);
  }
}
