import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Snapshots the supplier's quoted unit price at negotiation time
 * (`current_unit_price`) so the increase/decrease status in the
 * quotation tables stays correct even after the supplier resubmits
 * with new prices. Existing rounds are backfilled from the quoted
 * lines.
 */
export class AddNegotiationCurrentUnitPrice1731998000000 implements MigrationInterface {
  name = 'AddNegotiationCurrentUnitPrice1731998000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotation_negotiations"
      ADD COLUMN IF NOT EXISTS "current_unit_price" decimal(18,2)
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_quotation_negotiations"."current_unit_price"
      IS 'Đơn giá nhà cung cấp đang báo tại thời điểm bên mua đàm phán (snapshot để so sánh tăng/giảm với giá mục tiêu).'
    `);
    await queryRunner.query(`
      UPDATE "supplier_quotation_negotiations" n
      SET "current_unit_price" = ql."unit_price"
      FROM "supplier_quotation_lines" ql
      WHERE ql."supplier_quotation_id" = n."supplier_quotation_id"
        AND ql."sourcing_event_line_id" = n."sourcing_event_line_id"
        AND n."current_unit_price" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotation_negotiations"
      DROP COLUMN IF EXISTS "current_unit_price"
    `);
  }
}
