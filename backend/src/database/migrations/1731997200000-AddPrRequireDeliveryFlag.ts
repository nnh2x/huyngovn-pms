import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the `require_delivery` flag to purchase requisitions: delivery
 * is required at specified points, split per point on the goods lines'
 * allocations. Delivery fees are recorded later (at quotation time) on
 * those allocations — PRs no longer carry separate fee lines for new
 * requests. Backfilled from existing allocations/header location and
 * legacy delivery lines.
 */
export class AddPrRequireDeliveryFlag1731997200000 implements MigrationInterface {
  name = 'AddPrRequireDeliveryFlag1731997200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "require_delivery" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."require_delivery" IS 'Cờ yêu cầu giao hàng tại điểm chỉ định: true khi PR yêu cầu giao theo từng điểm giao trên các dòng (phí giao ghi nhận ở giai đoạn báo giá theo phân bổ, không tạo dòng phí riêng trên PR).';`,
    );
    await queryRunner.query(`
      UPDATE "purchase_requisitions" AS pr
      SET "require_delivery" = true
      WHERE pr."delivery_location_id" IS NOT NULL
         OR EXISTS (
           SELECT 1
           FROM "purchase_requisition_lines" AS line
           LEFT JOIN "purchase_requisition_line_delivery_allocations" AS a
             ON a."purchase_requisition_line_id" = line."id"
           WHERE line."purchase_requisition_id" = pr."id"
             AND (line."line_type" = 'delivery' OR a."id" IS NOT NULL)
         )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "require_delivery"`,
    );
  }
}
