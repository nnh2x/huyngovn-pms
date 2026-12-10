import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Snapshots the delivery-point code/name/address onto PR lines and
 * delivery allocations at creation time. Documents keep the address
 * suppliers priced against; later edits to the delivery-location
 * master data no longer rewrite history. Existing rows are backfilled
 * from the current master values.
 */
export class AddDeliveryLocationSnapshotToPrLines1731997100000 implements MigrationInterface {
  name = 'AddDeliveryLocationSnapshotToPrLines1731997100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'purchase_requisition_lines',
      'purchase_requisition_line_delivery_allocations',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "delivery_location_code" character varying(64)`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "delivery_location_name" character varying(255)`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "delivery_address" character varying(512)`,
      );
    }
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_lines"."delivery_location_code" IS 'Snapshot mã điểm giao tại thời điểm tạo dòng PR; không đổi khi danh mục điểm giao thay đổi sau này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_lines"."delivery_location_name" IS 'Snapshot tên điểm giao tại thời điểm tạo dòng PR; không đổi khi danh mục điểm giao thay đổi sau này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_lines"."delivery_address" IS 'Snapshot địa chỉ điểm giao tại thời điểm tạo dòng PR; supplier dùng địa chỉ này để tính chi phí giao hàng khi báo giá, không đổi khi danh mục điểm giao thay đổi sau này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."delivery_location_code" IS 'Snapshot mã điểm giao tại thời điểm tạo phân bổ giao hàng; không đổi khi danh mục điểm giao thay đổi sau này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."delivery_location_name" IS 'Snapshot tên điểm giao tại thời điểm tạo phân bổ giao hàng; không đổi khi danh mục điểm giao thay đổi sau này.';`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisition_line_delivery_allocations"."delivery_address" IS 'Snapshot địa chỉ điểm giao tại thời điểm tạo phân bổ giao hàng; không đổi khi danh mục điểm giao thay đổi sau này.';`,
    );
    const backfill = (table: string) => `
      UPDATE "${table}" AS t
      SET "delivery_location_code" = loc."code",
          "delivery_location_name" = loc."name",
          "delivery_address" = NULLIF(TRIM(
            CONCAT_WS(', ',
              NULLIF(TRIM(loc."address_line1"), ''),
              NULLIF(TRIM(COALESCE(loc."address_line2", '')), ''),
              NULLIF(TRIM(loc."city"), ''),
              NULLIF(TRIM(COALESCE(loc."postal_code", '')), ''),
              NULLIF(TRIM(loc."country"), '')
            )
          ), '')
      FROM "delivery_locations" AS loc
      WHERE loc."id" = t."delivery_location_id"
        AND t."delivery_location_id" IS NOT NULL
        AND t."delivery_location_code" IS NULL
    `;
    await queryRunner.query(backfill('purchase_requisition_lines'));
    await queryRunner.query(
      backfill('purchase_requisition_line_delivery_allocations'),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'purchase_requisition_lines',
      'purchase_requisition_line_delivery_allocations',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP COLUMN IF EXISTS "delivery_address"`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP COLUMN IF EXISTS "delivery_location_name"`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP COLUMN IF EXISTS "delivery_location_code"`,
      );
    }
  }
}
