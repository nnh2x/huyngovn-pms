import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTenantCurrenciesAndRates1731995300000 implements MigrationInterface {
  name = 'AddTenantCurrenciesAndRates1731995300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "currencies" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
        "code" varchar(3) NOT NULL,
        "name" varchar(100) NOT NULL,
        "symbol" varchar(8),
        "decimal_places" smallint NOT NULL DEFAULT 2 CHECK ("decimal_places" BETWEEN 0 AND 6),
        "status" varchar(16) NOT NULL DEFAULT 'active' CHECK ("status" IN ('active', 'inactive')),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_currencies_tenant_code" UNIQUE ("tenant_id", "code")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "currency_exchange_rates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
        "from_currency_id" uuid NOT NULL REFERENCES "currencies"("id") ON DELETE RESTRICT,
        "to_currency_id" uuid NOT NULL REFERENCES "currencies"("id") ON DELETE RESTRICT,
        "rate" numeric(20,10) NOT NULL CHECK ("rate" > 0),
        "rate_date" date NOT NULL DEFAULT CURRENT_DATE,
        "source" varchar(32) NOT NULL DEFAULT 'manual',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_currency_rates_tenant_pair" UNIQUE ("tenant_id", "from_currency_id", "to_currency_id"),
        CONSTRAINT "CHK_currency_rates_distinct" CHECK ("from_currency_id" <> "to_currency_id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_currencies_tenant" ON "currencies" ("tenant_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_currency_rates_tenant" ON "currency_exchange_rates" ("tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "currency_exchange_rates"`);
    await queryRunner.query(`DROP TABLE "currencies"`);
  }
}
