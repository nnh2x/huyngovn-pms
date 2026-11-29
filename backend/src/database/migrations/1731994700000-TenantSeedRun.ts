import { MigrationInterface, QueryRunner } from 'typeorm';

export class TenantSeedRun1731994700000 implements MigrationInterface {
  name = 'TenantSeedRun1731994700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tenant_seed_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "seed_key" character varying(64) NOT NULL,
        "seed_version" integer NOT NULL DEFAULT 1,
        "scenario" character varying(64) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'pending',
        "correlation_id" character varying(64) NOT NULL,
        "report" jsonb,
        "started_at" TIMESTAMPTZ,
        "completed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_seed_runs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_seed_runs_tenant"
          FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_tenant_seed_runs_tenant_key_version"
      ON "tenant_seed_runs" ("tenant_id", "seed_key", "seed_version")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_seed_runs"`);
  }
}
