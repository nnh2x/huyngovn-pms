import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * RFQ cancellation marks its live quotations `cancelled` (distinct from
 * supplier-withdrawn and buyer-rejected/closed), so the status check
 * constraint gains the new value.
 */
export class AllowCancelledSupplierQuotationStatus1732000000000 implements MigrationInterface {
  name = 'AllowCancelledSupplierQuotationStatus1732000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      DROP CONSTRAINT IF EXISTS "CHK_supplier_quotation_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD CONSTRAINT "CHK_supplier_quotation_status"
      CHECK (status IN ('draft', 'submitted', 'withdrawn', 'closed', 'cancelled'))
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_quotations"."status"
      IS 'Trạng thái xử lý hiện tại của báo giá nhà cung cấp (draft/submitted/withdrawn/closed/cancelled; closed = bên mua đã từ chối và đóng báo giá, cancelled = RFQ bị hủy).'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "supplier_quotations" SET "status" = 'withdrawn' WHERE "status" = 'cancelled'
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      DROP CONSTRAINT IF EXISTS "CHK_supplier_quotation_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD CONSTRAINT "CHK_supplier_quotation_status"
      CHECK (status IN ('draft', 'submitted', 'withdrawn', 'closed'))
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_quotations"."status"
      IS 'Trạng thái xử lý hiện tại của báo giá nhà cung cấp (draft/submitted/withdrawn/closed; closed = bên mua đã từ chối và đóng báo giá, nhà cung cấp phải gửi báo giá mới).'
    `);
  }
}
