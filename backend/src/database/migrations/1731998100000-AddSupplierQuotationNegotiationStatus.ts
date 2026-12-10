import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Materializes the derived negotiation status
 * (`none` / `negotiating` / `negotiated`) on supplier quotations.
 * A scheduled job in the backend rescans quotations every two
 * minutes and keeps this column correct (also refreshed right
 * after negotiation mutations); the frontend only displays the
 * value returned by the API.
 */
export class AddSupplierQuotationNegotiationStatus1731998100000 implements MigrationInterface {
  name = 'AddSupplierQuotationNegotiationStatus1731998100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations"
      ADD COLUMN IF NOT EXISTS "negotiation_status" character varying(16) NOT NULL DEFAULT 'none'
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "supplier_quotations"."negotiation_status"
      IS 'Trạng thái đàm phán đã lưu (none/negotiating/negotiated), được job quét mỗi 2 phút cập nhật từ các vòng đàm phán và quyết định của bên mua; frontend chỉ hiển thị giá trị này từ API.'
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_supplier_quotations_negotiation_status_scan"
      ON "supplier_quotations" ("status", "negotiation_status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_supplier_quotations_negotiation_status_scan"
    `);
    await queryRunner.query(`
      ALTER TABLE "supplier_quotations" DROP COLUMN IF EXISTS "negotiation_status"
    `);
  }
}
