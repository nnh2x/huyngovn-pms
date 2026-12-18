import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseOrderGenerationAwardGuard1732005100000 implements MigrationInterface {
  name = 'PurchaseOrderGenerationAwardGuard1732005100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ADD COLUMN "shipping_amount" decimal(18,2) NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" ADD COLUMN "shipping_amount" decimal(18,2) NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_purchase_order_generations_tenant_award" ON "purchase_order_generations" ("tenant_id", "award_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE "purchase_order_delivery_schedules" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_order_line_id" uuid NOT NULL,
        "delivery_location_id" uuid NOT NULL,
        "delivery_location_code" varchar(64),
        "delivery_location_name" varchar(255),
        "delivery_address_snapshot" varchar(512),
        "scheduled_quantity" decimal(18,4) NOT NULL,
        "shipping_amount" decimal(18,2) NOT NULL DEFAULT 0,
        "requested_delivery_date" date,
        "delivery_terms" text,
        "received_quantity" decimal(18,4) NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_order_delivery_schedules" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_delivery_schedule_line" FOREIGN KEY ("purchase_order_line_id") REFERENCES "purchase_order_lines"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_po_delivery_schedule_location" FOREIGN KEY ("delivery_location_id") REFERENCES "delivery_locations"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_po_delivery_schedule_line_location" ON "purchase_order_delivery_schedules" ("purchase_order_line_id", "delivery_location_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_po_delivery_schedule_tenant_line" ON "purchase_order_delivery_schedules" ("tenant_id", "purchase_order_line_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "purchase_order_delivery_schedules"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_purchase_order_generations_tenant_award"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_lines" DROP COLUMN IF EXISTS "shipping_amount"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" DROP COLUMN IF EXISTS "shipping_amount"`,
    );
  }
}
