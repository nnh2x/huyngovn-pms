import { MigrationInterface, QueryRunner } from 'typeorm';

export class OrganizationStructure1731990400000 implements MigrationInterface {
  name = 'OrganizationStructure1731990400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "org_units" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "type" character varying(16) NOT NULL,
        "code" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "parent_id" uuid,
        "manager_user_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_org_units" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_org_unit_type" CHECK (type IN ('branch', 'department')),
        CONSTRAINT "FK_org_units_parent" FOREIGN KEY ("parent_id")
          REFERENCES "org_units"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_org_units_manager" FOREIGN KEY ("manager_user_id")
          REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_org_units_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_org_units_tenant_code" ON "org_units" ("tenant_id", "code") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "employee_org_memberships" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "org_unit_id" uuid NOT NULL,
        "manager_user_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_org_memberships" PRIMARY KEY ("id"),
        CONSTRAINT "FK_emp_org_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_emp_org_unit" FOREIGN KEY ("org_unit_id")
          REFERENCES "org_units"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_emp_org_manager" FOREIGN KEY ("manager_user_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_emp_org_tenant_user" ON "employee_org_memberships" ("tenant_id", "user_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "employee_org_memberships"`);
    await queryRunner.query(`DROP TABLE "org_units"`);
  }
}
