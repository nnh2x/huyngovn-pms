import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetAvailability1731991800000 implements MigrationInterface {
  name = 'BudgetAvailability1731991800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "budget_commitments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "status" character varying(16) NOT NULL,
        "reference_type" character varying(64),
        "reference_id" character varying(128),
        "idempotency_key" character varying(128),
        "check_request_key" character varying(128),
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_commitments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_commitment_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_commitment_account" FOREIGN KEY ("budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_commitment_user" FOREIGN KEY ("created_by_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_budget_commitment_status" CHECK (
          status IN ('reserved', 'committed', 'consumed', 'released')
        ),
        CONSTRAINT "CHK_budget_commitment_amount_pos" CHECK (amount > 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_commitment_idempotency"
      ON "budget_commitments" ("tenant_id", "idempotency_key")
      WHERE "idempotency_key" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_budget_commitment_account_status"
      ON "budget_commitments" ("budget_account_id", "status")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_budget_commitment_check_request"
      ON "budget_commitments" ("tenant_id", "check_request_key")
      WHERE "check_request_key" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "budget_commitments"`);
  }
}