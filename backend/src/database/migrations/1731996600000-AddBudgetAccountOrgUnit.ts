import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds `org_unit_id` to budget accounts: the department (org unit) a
 * budget is allocated to. Null means a shared account usable by every
 * department (existing rows). PR creation only offers accounts whose
 * department matches the PR department (or shared accounts), so a
 * department's budget money is drawn from its own account.
 */
export class AddBudgetAccountOrgUnit1731996600000 implements MigrationInterface {
  name = 'AddBudgetAccountOrgUnit1731996600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "budget_accounts" ADD COLUMN IF NOT EXISTS "org_unit_id" uuid`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "budget_accounts"."org_unit_id" IS 'Định danh phòng ban (đơn vị tổ chức) được phân bổ ngân sách này; trống nếu tài khoản dùng chung cho mọi phòng ban.';`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "budget_accounts" DROP COLUMN IF EXISTS "org_unit_id"`,
    );
  }
}
