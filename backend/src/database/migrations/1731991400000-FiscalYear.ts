import { MigrationInterface, QueryRunner } from 'typeorm';

export class FiscalYear1731991400000 implements MigrationInterface {
  name = 'FiscalYear1731991400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "fiscal_years" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "code" character varying(32) NOT NULL,
        "starts_on" date NOT NULL,
        "ends_on" date NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'open',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_fiscal_years" PRIMARY KEY ("id"),
        CONSTRAINT "FK_fiscal_years_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_fiscal_year_status" CHECK (status IN ('open', 'closed'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_fiscal_years_tenant_code" ON "fiscal_years" ("tenant_id", "code")`,
    );

    await queryRunner.query(`
      CREATE TABLE "fiscal_periods" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "fiscal_year_id" uuid NOT NULL,
        "code" character varying(32) NOT NULL,
        "granularity" character varying(16) NOT NULL,
        "period_index" integer NOT NULL,
        "starts_on" date NOT NULL,
        "ends_on" date NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'open',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_fiscal_periods" PRIMARY KEY ("id"),
        CONSTRAINT "FK_fiscal_periods_year" FOREIGN KEY ("fiscal_year_id")
          REFERENCES "fiscal_years"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_fiscal_period_granularity" CHECK (granularity IN ('month', 'quarter')),
        CONSTRAINT "CHK_fiscal_period_status" CHECK (status IN ('open', 'closed'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_fiscal_periods_year_code" ON "fiscal_periods" ("fiscal_year_id", "code")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "fiscal_periods"`);
    await queryRunner.query(`DROP TABLE "fiscal_years"`);
  }
}
