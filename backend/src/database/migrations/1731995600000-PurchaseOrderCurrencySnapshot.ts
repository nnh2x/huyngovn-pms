import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseOrderCurrencySnapshot1731995600000 implements MigrationInterface {
  name = 'PurchaseOrderCurrencySnapshot1731995600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "base_currency" varchar(3) NOT NULL DEFAULT 'VND', ADD COLUMN IF NOT EXISTS "exchange_rate" numeric(20,10) NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS "exchange_rate_date" date, ADD COLUMN IF NOT EXISTS "exchange_rate_source" varchar(32)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_orders" DROP COLUMN IF EXISTS "exchange_rate_source", DROP COLUMN IF EXISTS "exchange_rate_date", DROP COLUMN IF EXISTS "exchange_rate", DROP COLUMN IF EXISTS "base_currency"`,
    );
  }
}
