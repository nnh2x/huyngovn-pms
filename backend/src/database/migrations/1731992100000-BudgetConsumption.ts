import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetConsumption1731992100000 implements MigrationInterface {
  name = 'BudgetConsumption1731992100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "po_budget_commitments"
      ADD COLUMN "consumed_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      CREATE TABLE "budget_consumptions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "po_budget_commitment_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "kind" character varying(16) NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "source_reference" character varying(128) NOT NULL,
        "idempotency_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_consumptions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_consumption_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_consumption_commitment" FOREIGN KEY ("po_budget_commitment_id") REFERENCES "po_budget_commitments"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_consumption_account" FOREIGN KEY ("budget_account_id") REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_budget_consumption_kind" CHECK (kind IN ('consume', 'reverse')),
        CONSTRAINT "CHK_budget_consumption_amount_pos" CHECK (amount > 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_consumption_idempotency"
      ON "budget_consumptions" ("tenant_id", "idempotency_key")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "budget_consumptions"`);
    await queryRunner.query(
      `ALTER TABLE "po_budget_commitments" DROP COLUMN "consumed_amount"`,
    );
  }
}
