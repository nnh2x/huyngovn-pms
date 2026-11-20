import { MigrationInterface, QueryRunner } from 'typeorm';

export class PoBudgetPurchaseOrderLink1731993600000 implements MigrationInterface {
  name = 'PoBudgetPurchaseOrderLink1731993600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "po_budget_commitments"
      ADD COLUMN "purchase_order_id" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "po_budget_commitments"
      ADD CONSTRAINT "FK_po_budget_commitments_po" FOREIGN KEY ("purchase_order_id")
        REFERENCES "purchase_orders"("id") ON DELETE RESTRICT
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_po_budget_commitments_po_line"
        ON "po_budget_commitments" ("tenant_id", "purchase_order_id", "purchase_requisition_line_id")
        WHERE purchase_order_id IS NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "purchase_orders"
      ADD COLUMN "budget_committed_at" TIMESTAMP
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "purchase_orders" DROP COLUMN "budget_committed_at"
    `);
    await queryRunner.query(`DROP INDEX "IDX_po_budget_commitments_po_line"`);
    await queryRunner.query(`
      ALTER TABLE "po_budget_commitments" DROP CONSTRAINT "FK_po_budget_commitments_po"
    `);
    await queryRunner.query(`
      ALTER TABLE "po_budget_commitments" DROP COLUMN "purchase_order_id"
    `);
  }
}
