import { MigrationInterface, QueryRunner } from 'typeorm';

export class UnitsOfMeasure1731991100000 implements MigrationInterface {
  name = 'UnitsOfMeasure1731991100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "units_of_measure" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "code" character varying(32) NOT NULL,
        "name" character varying(255) NOT NULL,
        "decimal_precision" smallint NOT NULL DEFAULT 4,
        "rounding_policy" character varying(16) NOT NULL DEFAULT 'half_up',
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_units_of_measure" PRIMARY KEY ("id"),
        CONSTRAINT "FK_units_of_measure_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_uom_status" CHECK (status IN ('active', 'inactive')),
        CONSTRAINT "CHK_uom_rounding" CHECK (rounding_policy IN ('half_up', 'down', 'up'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_units_of_measure_tenant_code" ON "units_of_measure" ("tenant_id", "code")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_units_of_measure_tenant" ON "units_of_measure" ("tenant_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "uom_conversions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "from_uom_id" uuid NOT NULL,
        "to_uom_id" uuid NOT NULL,
        "factor" numeric(20, 10) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_uom_conversions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_uom_conversions_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_uom_conversions_from" FOREIGN KEY ("from_uom_id")
          REFERENCES "units_of_measure"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_uom_conversions_to" FOREIGN KEY ("to_uom_id")
          REFERENCES "units_of_measure"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_uom_conversion_factor" CHECK (factor > 0),
        CONSTRAINT "CHK_uom_conversion_distinct" CHECK (from_uom_id <> to_uom_id)
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_uom_conversions_tenant_from_to" ON "uom_conversions" ("tenant_id", "from_uom_id", "to_uom_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_uom_conversions_tenant" ON "uom_conversions" ("tenant_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "uom_conversions"`);
    await queryRunner.query(`DROP TABLE "units_of_measure"`);
  }
}
