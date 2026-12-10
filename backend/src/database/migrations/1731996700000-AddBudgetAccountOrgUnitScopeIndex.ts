import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Widens the active budget-account scope unique index to include the
 * department: previously only one active account could exist per
 * (tenant, fiscal period, cost center, item category), which prevented
 * giving each department its own account in the same period. The new
 * index also keys on COALESCE(org_unit_id, zero-uuid), so shared
 * accounts (org_unit_id null) still allow exactly one per scope while
 * each department may have its own.
 */
export class AddBudgetAccountOrgUnitScopeIndex1731996700000 implements MigrationInterface {
  name = 'AddBudgetAccountOrgUnitScopeIndex1731996700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_budget_accounts_scope_active"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_accounts_scope_active" ON "budget_accounts" (
        "tenant_id",
        "fiscal_period_id",
        COALESCE("cost_center_id", '00000000-0000-0000-0000-000000000000'::uuid),
        COALESCE("org_unit_id", '00000000-0000-0000-0000-000000000000'::uuid),
        COALESCE("item_category_id", '00000000-0000-0000-0000-000000000000'::uuid)
      ) WHERE "status" = 'active'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_budget_accounts_scope_active"`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_accounts_scope_active" ON "budget_accounts" (
        "tenant_id",
        "fiscal_period_id",
        COALESCE("cost_center_id", '00000000-0000-0000-0000-000000000000'::uuid),
        COALESCE("item_category_id", '00000000-0000-0000-0000-000000000000'::uuid)
      ) WHERE "status" = 'active'
    `);
  }
}
