import { MigrationInterface, QueryRunner } from 'typeorm';

export class EmployeeManagement1731990500000 implements MigrationInterface {
  name = 'EmployeeManagement1731990500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "account_status" character varying(16) NOT NULL DEFAULT 'active'
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD CONSTRAINT "CHK_users_account_status"
      CHECK (account_status IN ('active', 'inactive'))
    `);

    await queryRunner.query(`
      CREATE TABLE "employee_profiles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "tenant_id" uuid NOT NULL,
        "employee_code" character varying(64) NOT NULL,
        "full_name" character varying(255) NOT NULL,
        "job_title" character varying(128),
        "reports_to_user_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_profiles_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_employee_profiles_reports_to" FOREIGN KEY ("reports_to_user_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_employee_profiles_user" ON "employee_profiles" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_employee_profiles_tenant_code" ON "employee_profiles" ("tenant_id", "employee_code")`,
    );

    await queryRunner.query(`
      CREATE TABLE "approval_delegations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "delegator_user_id" uuid NOT NULL,
        "delegate_user_id" uuid NOT NULL,
        "starts_at" TIMESTAMPTZ NOT NULL,
        "ends_at" TIMESTAMPTZ NOT NULL,
        "scope" character varying(255) NOT NULL DEFAULT 'approval',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_approval_delegations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_delegation_delegator" FOREIGN KEY ("delegator_user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_delegation_delegate" FOREIGN KEY ("delegate_user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "approval_delegations"`);
    await queryRunner.query(`DROP TABLE "employee_profiles"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "CHK_users_account_status"`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "account_status"`);
  }
}
