import { MigrationInterface, QueryRunner } from 'typeorm';

export class PrBudgetReservation1731991900000 implements MigrationInterface {
  name = 'PrBudgetReservation1731991900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "purchase_requisitions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "document_number" character varying(32) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'draft',
        "fiscal_period_id" uuid NOT NULL,
        "submit_idempotency_key" character varying(128),
        "line_version" integer NOT NULL DEFAULT 1,
        "created_by_user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_purchase_requisitions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pr_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_fiscal_period" FOREIGN KEY ("fiscal_period_id")
          REFERENCES "fiscal_periods"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_pr_created_by" FOREIGN KEY ("created_by_user_id")
          REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_pr_status" CHECK (
          status IN ('draft', 'submitted', 'cancelled', 'recalled', 'rejected')
        )
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_pr_tenant_doc_no"
      ON "purchase_requisitions" ("tenant_id", "document_number")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_pr_submit_idempotency"
      ON "purchase_requisitions" ("tenant_id", "submit_idempotency_key")
      WHERE "submit_idempotency_key" IS NOT NULL AND "status" = 'submitted'
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_requisition_lines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_requisition_id" uuid NOT NULL,
        "line_number" integer NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "description" character varying(255),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pr_lines" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pr_line_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_line_pr" FOREIGN KEY ("purchase_requisition_id")
          REFERENCES "purchase_requisitions"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_line_budget" FOREIGN KEY ("budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_pr_line_amount_pos" CHECK (amount > 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_pr_line_number"
      ON "purchase_requisition_lines" ("purchase_requisition_id", "line_number")
    `);

    await queryRunner.query(`
      CREATE TABLE "pr_budget_reservations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "purchase_requisition_id" uuid NOT NULL,
        "purchase_requisition_line_id" uuid NOT NULL,
        "budget_account_id" uuid NOT NULL,
        "amount" numeric(18,2) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'active',
        "line_version" integer NOT NULL,
        "release_reason" character varying(16),
        "released_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pr_budget_reservations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pr_res_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_res_pr" FOREIGN KEY ("purchase_requisition_id")
          REFERENCES "purchase_requisitions"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_res_line" FOREIGN KEY ("purchase_requisition_line_id")
          REFERENCES "purchase_requisition_lines"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pr_res_budget" FOREIGN KEY ("budget_account_id")
          REFERENCES "budget_accounts"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_pr_res_status" CHECK (status IN ('active', 'released')),
        CONSTRAINT "CHK_pr_res_amount_pos" CHECK (amount > 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_pr_res_active_line"
      ON "pr_budget_reservations" ("purchase_requisition_line_id")
      WHERE "status" = 'active'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "pr_budget_reservations"`);
    await queryRunner.query(`DROP TABLE "purchase_requisition_lines"`);
    await queryRunner.query(`DROP TABLE "purchase_requisitions"`);
  }
}
