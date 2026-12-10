import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `quotation_exchange_rates` (JSONB) to purchase requisitions: the
 * per-currency exchange-rate snapshot taken at creation time for every
 * accepted quotation currency. Existing rows that were already
 * submitted carry their resolved primary-currency rate, so backfill
 * only those; drafts not yet submitted keep NULL (their primary rate
 * snapshot is written at submit time as before).
 */
export class AddPrQuotationExchangeRates1731996100000 implements MigrationInterface {
  name = 'AddPrQuotationExchangeRates1731996100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "quotation_exchange_rates" jsonb`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."quotation_exchange_rates" IS 'Snapshot tỷ giá quy đổi từ từng tiền tệ chấp nhận báo giá sang tiền tệ cơ sở tại thời điểm tạo yêu cầu (mảng [{currency, baseCurrency, rate, rateDate, source}]); rate null khi chưa có tỷ giá trong danh mục. Chỉ để đối chiếu báo giá, không dùng quy đổi ngân sách.';`,
    );
    await queryRunner.query(`
      UPDATE "purchase_requisitions"
      SET "quotation_exchange_rates" = jsonb_build_array(
        jsonb_build_object(
          'currency', "currency",
          'baseCurrency', "base_currency",
          'rate', "exchange_rate",
          'rateDate', "exchange_rate_date",
          'source', "exchange_rate_source"
        )
      )
      WHERE "quotation_exchange_rates" IS NULL AND "exchange_rate_date" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "quotation_exchange_rates"`,
    );
  }
}
