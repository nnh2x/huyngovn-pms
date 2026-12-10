import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `delivery_location_id` to purchase requisition lines so each
 * delivery-charge line carries the structured delivery-point record
 * (not just the point name in its description). Suppliers read this
 * link — plus the location address — when pricing delivery on a
 * quotation. Backfills single-location PRs from their allocations.
 */
export class AddPrLineDeliveryLocationId1731997000000 implements MigrationInterface {
  name = 'AddPrLineDeliveryLocationId1731997000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" ADD COLUMN IF NOT EXISTS "delivery_location_id" uuid`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_lines"."delivery_location_id" IS 'Định danh điểm giao hàng của dòng này (dòng phí giao hàng gắn điểm giao để supplier tính chi phí giao hàng khi báo giá).';`,
    );
    await queryRunner.query(`
      UPDATE "purchase_requisition_lines" AS line
      SET "delivery_location_id" = sub.location_id
      FROM (
        SELECT prl."purchase_requisition_id" AS pr_id,
               MIN(a."delivery_location_id"::text)::uuid AS location_id
        FROM "purchase_requisition_line_delivery_allocations" AS a
        INNER JOIN "purchase_requisition_lines" AS prl
          ON prl."id" = a."purchase_requisition_line_id"
        GROUP BY prl."purchase_requisition_id"
        HAVING COUNT(DISTINCT a."delivery_location_id") = 1
      ) AS sub
      WHERE line."purchase_requisition_id" = sub.pr_id
        AND line."line_type" = 'delivery'
        AND line."delivery_location_id" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisition_lines" DROP COLUMN IF EXISTS "delivery_location_id"`,
    );
  }
}
