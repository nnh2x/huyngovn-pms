import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drops the single budget exchange-rate columns on purchase
 * requisitions (`exchange_rate`, `exchange_rate_date`,
 * `exchange_rate_source`). The resolved primary-currency rate is now
 * stored in the `quotation_exchange_rates` snapshot list (first entry
 * = primary currency), so the single-rate columns are redundant.
 * Historical submitted PRs already had their rate copied into the
 * snapshot list by the AddPrQuotationExchangeRates backfill.
 */
export class DropPrExchangeRateColumns1731996500000 implements MigrationInterface {
  name = 'DropPrExchangeRateColumns1731996500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "exchange_rate"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "exchange_rate_date"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "exchange_rate_source"`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "exchange_rate" decimal(20,10) NOT NULL DEFAULT '1'`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate" IS 'Tỷ giá quy đổi từ tiền tệ giao dịch sang tiền tệ cơ sở áp dụng cho yêu cầu này (1 khi trùng tiền tệ).';`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "exchange_rate_date" date`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate_date" IS 'Ngày hiệu lực của tỷ giá quy đổi đã áp dụng cho yêu cầu.';`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "exchange_rate_source" character varying(32)`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "purchase_requisitions"."exchange_rate_source" IS 'Nguồn cung cấp tỷ giá đã áp dụng (ví dụ nhập tay, cùng tiền tệ, hoặc tên hệ thống tỷ giá).';`,
    );
  }
}
