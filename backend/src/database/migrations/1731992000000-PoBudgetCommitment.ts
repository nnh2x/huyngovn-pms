import { MigrationInterface, QueryRunner } from 'typeorm';

export class PoBudgetCommitment1731992000000 implements MigrationInterface {
  name = 'PoBudgetCommitment1731992000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "pr_budget_reservations"
      ADD COLUMN "committed_amount" numeric(18,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      CREATE TABLE "po_budget_commitments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_requisition_id" uuid NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "purchase_order_reference" character varying(64) NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "reserved_amount_applied" numeric(18,2) NOT NULL,
        "idempotency_key" character varying(128) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_po_budget_commitments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_po_commit_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_po_commit_pr" FOREIGN KEY ("purchase_requisition_id") REFERENCES "purchase_requisitions"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_po_commit_pr_line" FOREIGN KEY ("purchase_requisition_line_id") REFERENCES "purchase_requisition_lines"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_po_commit_budget" FOREIGN KEY ("budget_account_id") REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_po_commit_amount_pos" CHECK (amount > 0),
        CONSTRAINT "CHK_po_commit_reserved_nonneg" CHECK (reserved_amount_applied >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_commit_idempotency"
      ON "po_budget_commitments" ("tenant_id", "idempotency_key", "purchase_requisition_line_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "po_budget_commitments"`);
    await queryRunner.query(
      `ALTER TABLE "pr_budget_reservations" DROP COLUMN "committed_amount"`,
    );
  }
}
