import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCurrencyRateMetadata1731995400000 implements MigrationInterface {
  name = 'AddCurrencyRateMetadata1731995400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "currency_exchange_rates"
        ADD COLUMN IF NOT EXISTS "rate_date" date NOT NULL DEFAULT CURRENT_DATE,
        ADD COLUMN IF NOT EXISTS "source" varchar(32) NOT NULL DEFAULT 'manual'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "currency_exchange_rates"
        DROP COLUMN IF EXISTS "source",
        DROP COLUMN IF EXISTS "rate_date"
    `);
  }
}
