import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetAllocationAdjustment1731991700000 implements MigrationInterface {
  name = 'BudgetAllocationAdjustment1731991700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "budget_accounts"
      ADD COLUMN "allocated_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      CREATE TABLE "budget_adjustment_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "kind" character varying(16) NOT NULL,
        "source_budget_account_id" uuid,
        "target_budget_account_id" uuid,
        "amount" numeric(18,2) NOT NULL,
        "status" character varying(24) NOT NULL DEFAULT 'pending_approval',
        "reason" text,
        "idempotency_key" character varying(128),
        "created_by_user_id" uuid NOT NULL,
        "decided_by_user_id" uuid,
        "decided_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_adjustment_requests" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_adj_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_adj_source" FOREIGN KEY ("source_budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_adj_target" FOREIGN KEY ("target_budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_adj_created_by" FOREIGN KEY ("created_by_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_adj_decided_by" FOREIGN KEY ("decided_by_user_id")
          REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_budget_adj_kind" CHECK (
          kind IN ('increase', 'decrease', 'transfer')
        ),
        CONSTRAINT "CHK_budget_adj_status" CHECK (
          status IN ('pending_approval', 'approved', 'rejected', 'cancelled')
        ),
        CONSTRAINT "CHK_budget_adj_amount_pos" CHECK (amount > 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_budget_adj_idempotency"
      ON "budget_adjustment_requests" ("tenant_id", "idempotency_key")
      WHERE "idempotency_key" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "budget_adjustment_ledger_entries" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "adjustment_request_id" uuid,
        "entry_type" character varying(24) NOT NULL,
        "amount_delta" numeric(18,2) NOT NULL,
        "balance_after" numeric(18,2) NOT NULL,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_adj_ledger" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_ledger_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_ledger_account" FOREIGN KEY ("budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_ledger_request" FOREIGN KEY ("adjustment_request_id")
          REFERENCES "budget_adjustment_requests"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_budget_ledger_user" FOREIGN KEY ("created_by_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_budget_ledger_entry_type" CHECK (
          entry_type IN (
            'initial_allocation', 'increase', 'decrease', 'transfer_in', 'transfer_out'
          )
        )
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_budget_ledger_account" ON "budget_adjustment_ledger_entries" ("budget_account_id", "created_at")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "budget_adjustment_ledger_entries"`);
    await queryRunner.query(`DROP TABLE "budget_adjustment_requests"`);
    await queryRunner.query(
      `ALTER TABLE "budget_accounts" DROP COLUMN "allocated_amount"`,
    );
  }
}
