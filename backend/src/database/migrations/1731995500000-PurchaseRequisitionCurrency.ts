import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseRequisitionCurrency1731995500000 implements MigrationInterface {
  name = 'PurchaseRequisitionCurrency1731995500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" ADD COLUMN IF NOT EXISTS "currency" varchar(3) NOT NULL DEFAULT 'VND', ADD COLUMN IF NOT EXISTS "base_currency" varchar(3) NOT NULL DEFAULT 'VND', ADD COLUMN IF NOT EXISTS "exchange_rate" numeric(20,10) NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS "exchange_rate_date" date, ADD COLUMN IF NOT EXISTS "exchange_rate_source" varchar(32)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_requisitions" DROP COLUMN IF EXISTS "exchange_rate_source", DROP COLUMN IF EXISTS "exchange_rate_date", DROP COLUMN IF EXISTS "exchange_rate", DROP COLUMN IF EXISTS "base_currency", DROP COLUMN IF EXISTS "currency"`,
    );
  }
}
