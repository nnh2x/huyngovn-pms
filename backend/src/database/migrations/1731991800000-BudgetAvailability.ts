import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetAvailability1731991800000 implements MigrationInterface {
  name = 'BudgetAvailability1731991800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "budget_accounts"
      ADD COLUMN "reserved_amount" numeric(18,2) NOT NULL DEFAULT 0,
      ADD COLUMN "committed_amount" numeric(18,2) NOT NULL DEFAULT 0,
      ADD COLUMN "consumed_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "budget_accounts"
      DROP COLUMN "consumed_amount",
      DROP COLUMN "committed_amount",
      DROP COLUMN "reserved_amount"
    `);
  }
}
