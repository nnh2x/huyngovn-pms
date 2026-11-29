import { MigrationInterface, QueryRunner } from 'typeorm';

export class BudgetLedger1731992300000 implements MigrationInterface {
  name = 'BudgetLedger1731992300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "budget_ledger_entries" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "event_type" character varying(16) NOT NULL,
        "event_key" character varying(255) NOT NULL,
        "source_type" character varying(64) NOT NULL,
        "source_id" character varying(128) NOT NULL,
        "allocated_delta" numeric(18,2) NOT NULL DEFAULT 0,
        "reserved_delta" numeric(18,2) NOT NULL DEFAULT 0,
        "committed_delta" numeric(18,2) NOT NULL DEFAULT 0,
        "consumed_delta" numeric(18,2) NOT NULL DEFAULT 0,
        "allocated_balance" numeric(18,2) NOT NULL,
        "reserved_balance" numeric(18,2) NOT NULL,
        "committed_balance" numeric(18,2) NOT NULL,
        "consumed_balance" numeric(18,2) NOT NULL,
        "created_by_user_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_budget_ledger_entries" PRIMARY KEY ("id"),
        CONSTRAINT "FK_budget_ledger_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_budget_ledger_account" FOREIGN KEY ("budget_account_id") REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_budget_ledger_user" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_budget_ledger_event_type" CHECK (event_type IN ('allocate', 'reserve', 'release', 'commit', 'consume', 'reverse'))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_budget_ledger_event_key" ON "budget_ledger_entries" ("tenant_id", "event_key")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_budget_ledger_account_created" ON "budget_ledger_entries" ("budget_account_id", "created_at")`,
    );
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION prevent_budget_ledger_mutation()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'budget ledger entries are immutable';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await queryRunner.query(`
      CREATE TRIGGER "TRG_budget_ledger_immutable"
      BEFORE UPDATE OR DELETE ON "budget_ledger_entries"
      FOR EACH ROW EXECUTE FUNCTION prevent_budget_ledger_mutation()
    `);
    await queryRunner.query(`
      INSERT INTO "budget_ledger_entries" (
        "tenant_id", "budget_account_id", "event_type", "event_key", "source_type", "source_id",
        "allocated_delta", "reserved_delta", "committed_delta", "consumed_delta",
        "allocated_balance", "reserved_balance", "committed_balance", "consumed_balance"
      )
      SELECT tenant_id, id, 'allocate', 'migration:1731992300000:' || id, 'migration', '1731992300000',
        allocated_amount, reserved_amount, committed_amount, consumed_amount,
        allocated_amount, reserved_amount, committed_amount, consumed_amount
      FROM budget_accounts
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "budget_ledger_entries"`);
    await queryRunner.query(`DROP FUNCTION prevent_budget_ledger_mutation()`);
  }
}
