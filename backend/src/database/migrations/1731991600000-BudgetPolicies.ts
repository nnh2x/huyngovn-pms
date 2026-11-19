import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetPolicies1731991600000 implements MigrationInterface {
  name = 'BudgetPolicies1731991600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "budget_accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "fiscal_period_id" uuid NOT NULL,
        "cost_center_id" uuid,
        "item_category_id" uuid,
        "code" character varying(64) NOT NULL,
        "name" character varying(255) NOT NULL,
        "approval_threshold_amount" numeric(18,2) NOT NULL DEFAULT 0,
        "overspend_policy" character varying(32) NOT NULL DEFAULT 'block',
        "policy_version" integer NOT NULL DEFAULT 1,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_accounts" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_accounts_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_accounts_fiscal_period" FOREIGN KEY ("fiscal_period_id")
          REFERENCES "fiscal_periods"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_accounts_cost_center" FOREIGN KEY ("cost_center_id")
          REFERENCES "cost_centers"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_budget_accounts_item_category" FOREIGN KEY ("item_category_id")
          REFERENCES "item_categories"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_budget_account_status" CHECK (status IN ('active', 'inactive')),
        CONSTRAINT "CHK_budget_overspend_policy" CHECK (
          overspend_policy IN ('block', 'warn', 'allow_with_approval')
        )
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_budget_accounts_tenant_code" ON "budget_accounts" ("tenant_id", "code")`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_accounts_scope_active" ON "budget_accounts" (
        "tenant_id",
        "fiscal_period_id",
        COALESCE("cost_center_id", '00000000-0000-0000-0000-000000000000'::uuid),
        COALESCE("item_category_id", '00000000-0000-0000-0000-000000000000'::uuid)
      ) WHERE "status" = 'active'
    `);

    await queryRunner.query(`
      CREATE TABLE "budget_account_policy_revisions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "version" integer NOT NULL,
        "approval_threshold_amount" numeric(18,2) NOT NULL,
        "overspend_policy" character varying(32) NOT NULL,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_account_policy_revisions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_policy_rev_account" FOREIGN KEY ("budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_policy_rev_user" FOREIGN KEY ("created_by_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_budget_policy_rev_overspend" CHECK (
          overspend_policy IN ('block', 'warn', 'allow_with_approval')
        )
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_budget_policy_rev_version" ON "budget_account_policy_revisions" ("budget_account_id", "version")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "budget_account_policy_revisions"`);
    await queryRunner.query(`DROP TABLE "budget_accounts"`);
  }
}
