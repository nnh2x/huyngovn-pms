import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the normalized `purchase_requisition_line_delivery_allocations`
 * table: one row per (PR line, delivery point) split with the quantity
 * to deliver there. Backfills rows for PRs that captured a single
 * header delivery location, covering each line's full quantity.
 */
export class AddPrLineDeliveryAllocations1731996400000 implements MigrationInterface {
  name = 'AddPrLineDeliveryAllocations1731996400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "purchase_requisition_line_delivery_allocations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "delivery_location_id" uuid NOT NULL,
        "quantity" decimal(18,4) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_requisition_line_delivery_allocations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pr_line_delivery_allocations_line"
          FOREIGN KEY ("purchase_requisition_line_id") REFERENCES "purchase_requisition_lines"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_line_delivery_allocations_location"
          FOREIGN KEY ("delivery_location_id") REFERENCES "delivery_locations"("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_pr_line_delivery_allocations_line_location"
      ON "purchase_requisition_line_delivery_allocations" ("purchase_requisition_line_id", "delivery_location_id")
    `);
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."tenant_id" IS 'Tenant sở hữu và phân vùng dữ liệu của phân bổ giao hàng.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."purchase_requisition_line_id" IS 'Định danh dòng yêu cầu mua hàng được phân bổ giao.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."delivery_location_id" IS 'Định danh kho giao (điểm giao hàng) nhận phần số lượng này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."quantity" IS 'Số lượng của dòng được giao tại điểm giao này (các phân bổ của một dòng cộng lại bằng số lượng của dòng).';`,
    );
    await queryRunner.query(`
      INSERT INTO "purchase_requisition_line_delivery_allocations"
        ("tenant_id", "purchase_requisition_line_id", "delivery_location_id", "quantity")
      SELECT pr."tenant_id", line."id", pr."delivery_location_id", COALESCE(line."quantity", '1')
      FROM "purchase_requisition_lines" AS line
      INNER JOIN "purchase_requisitions" AS pr ON pr."id" = line."purchase_requisition_id"
      WHERE pr."delivery_location_id" IS NOT NULL
      ON CONFLICT DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS "purchase_requisition_line_delivery_allocations"`,
    );
  }
}
