import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `quotation_currencies` (JSONB string[]) to purchase requisitions:
 * the list of currencies suppliers may quote in. The first entry is the
 * PR's primary transaction currency (`currency` column, unchanged) and
 * remains the only currency used for exchange-rate/budget conversion —
 * budgets are denominated in the base currency (VND). Existing rows are
 * backfilled with their single transaction currency.
 */
export class AddPrQuotationCurrencies1731996000000 implements MigrationInterface {
  name = 'AddPrQuotationCurrencies1731996000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "quotation_currencies" jsonb`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."quotation_currencies" IS 'Danh sách tiền tệ chấp nhận báo giá cho yêu cầu này (nhà cung cấp được báo giá bằng bất kỳ tiền tệ nào trong danh sách); phần tử đầu tiên là tiền tệ chính của yêu cầu.';`,
    );
    await queryRunner.query(
      `UPDATE "purchase_requisitions" SET "quotation_currencies" = jsonb_build_array(UPPER("currency")) WHERE "quotation_currencies" IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "quotation_currencies"`,
    );
  }
}
