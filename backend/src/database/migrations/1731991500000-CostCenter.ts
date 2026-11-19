import { MigrationInterface, QueryRunner } from 'typeorm';

export class CostCenter1731991500000 implements MigrationInterface {
  name = 'CostCenter1731991500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "cost_centers" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "code" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "parent_id" uuid,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cost_centers" PRIMARY KEY ("id"),
        CONSTRAINT "FK_cost_centers_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_cost_centers_parent" FOREIGN KEY ("parent_id")
          REFERENCES "cost_centers"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_cost_center_status" CHECK (status IN ('active', 'inactive'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_cost_centers_tenant_code" ON "cost_centers" ("tenant_id", "code")`,
    );

    await queryRunner.query(`
      CREATE TABLE "cost_center_org_units" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "cost_center_id" uuid NOT NULL,
        "org_unit_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cost_center_org_units" PRIMARY KEY ("id"),
        CONSTRAINT "FK_cc_org_cost_center" FOREIGN KEY ("cost_center_id")
          REFERENCES "cost_centers"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_cc_org_org_unit" FOREIGN KEY ("org_unit_id")
          REFERENCES "org_units"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_cc_org_pair" ON "cost_center_org_units" ("cost_center_id", "org_unit_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "cost_center_budget_managers" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "cost_center_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cost_center_budget_managers" PRIMARY KEY ("id"),
        CONSTRAINT "FK_cc_mgr_cost_center" FOREIGN KEY ("cost_center_id")
          REFERENCES "cost_centers"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_cc_mgr_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_cc_mgr_pair" ON "cost_center_budget_managers" ("cost_center_id", "user_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "cost_center_budget_managers"`);
    await queryRunner.query(`DROP TABLE "cost_center_org_units"`);
    await queryRunner.query(`DROP TABLE "cost_centers"`);
  }
}
