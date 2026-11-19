import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetRelease1731992200000 implements MigrationInterface {
  name = 'BudgetRelease1731992200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "po_budget_commitments"
      ADD COLUMN "released_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      CREATE TABLE "budget_releases" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "po_budget_commitment_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "reason" character varying(256) NOT NULL,
        "idempotency_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_releases" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_release_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_release_commitment" FOREIGN KEY ("po_budget_commitment_id") REFERENCES "po_budget_commitments"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_release_account" FOREIGN KEY ("budget_account_id") REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_budget_release_amount_pos" CHECK (amount > 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_release_idempotency"
      ON "budget_releases" ("tenant_id", "idempotency_key")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "budget_releases"`);
    await queryRunner.query(
      `ALTER TABLE "po_budget_commitments" DROP COLUMN "released_amount"`,
    );
  }
}
